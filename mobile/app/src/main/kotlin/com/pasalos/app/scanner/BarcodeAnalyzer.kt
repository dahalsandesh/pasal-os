package com.pasalos.app.scanner

import android.os.SystemClock
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.common.InputImage
import com.pasalos.app.model.BarcodeFormatMode
import com.pasalos.app.model.CameraPowerProfile
import com.pasalos.app.model.ContrastMode
import com.pasalos.app.model.EvMode
import com.pasalos.app.model.FlashMode
import com.pasalos.app.model.TelemetryState

data class DetectedBarcode(
  val code: String,
  val format: String,
  val decodeLatencyMs: Long,
)

/**
 * CameraX ImageAnalysis pipeline running Y-plane grayscale extraction, battery-saving
 * burst throttling, auto-torch, anti-glare EV, smart zoom, and multi-frame consensus.
 */
class BarcodeAnalyzer(
  private val onBarcodeDetected: (DetectedBarcode) -> Unit,
  private val onFrameBarcodesObserved: (Set<Pair<String, String>>, Long) -> Unit,
  private val onTelemetryUpdated: (TelemetryState) -> Unit,
  private val onAutoTorchChanged: (Boolean) -> Unit,
  private val onAdaptiveEvChanged: (Int) -> Unit,
  private val onAutoZoomRequested: (Float) -> Unit,
  private val onScanQualityHint: (String?) -> Unit = {},
) : ImageAnalysis.Analyzer {

  private val yPlaneProcessor = YPlaneProcessor()
  private val autoFlashController = AutoFlashController()
  private val autoExposureController = AutoExposureController()
  private val autoZoomController = AutoZoomController()
  private val frameThrottle = FrameThrottle()
  private val consensusGate = BarcodeConsensusGate()
  private val scannerLock = Any()

  @Volatile var formatMode: BarcodeFormatMode = BarcodeFormatMode.AUTO_1D_PRIORITY
  @Volatile var allowUnchecked1DFormats: Boolean = false
  @Volatile var bypassConsensus: Boolean = false
  @Volatile var contrastMode: ContrastMode = ContrastMode.AUTO
  @Volatile var flashMode: FlashMode = FlashMode.AUTO
  @Volatile var evMode: EvMode = EvMode.AUTO
  @Volatile var manualEvSteps: Int = 0
  @Volatile var evMinIndex: Int = 0
  @Volatile var evMaxIndex: Int = 0
  @Volatile var autoZoomEnabled: Boolean = true
  @Volatile var currentZoomRatio: Float = 1.5f
  @Volatile var minZoomRatio: Float = 1.0f
  @Volatile var maxZoomRatio: Float = 4.0f
  @Volatile var defaultLaunchZoom: Float = 1.5f
  @Volatile var isPaused: Boolean = false

  @Volatile
  var cameraPowerProfile: CameraPowerProfile = CameraPowerProfile.BATTERY_SAVER
    set(value) {
      field = value
      frameThrottle.updateIntervals(value.idleIntervalMs, value.burstIntervalMs)
    }

  private var oneDFastScanner: BarcodeScanner? = null
  private var cachedAllowUnchecked1D: Boolean? = null
  private var oneDAnd2DScanner: BarcodeScanner? = null

  private var analyzedFrameCount: Long = 0L
  private var struggleContrastFrames: Int = 0
  private var edgeClippedStreak: Int = 0
  private var lastQualityHint: String? = null
  private var lastAnalyzedTimestampNs: Long = 0L
  private var smoothedFps: Float = 0f
  private var lastTelemetryPublishMs: Long = 0L
  private var lastKnownTorchState: Boolean? = null
  private var lastKnownEvSteps: Int? = null

  fun notifyManualZoom() {
    autoZoomController.onManualZoom(SystemClock.elapsedRealtime())
  }

  fun resetForNextItem() {
    autoZoomController.reset()
    autoExposureController.resetToBaseline(autoFlashController.isTorchActive, evMinIndex, evMaxIndex)
    consensusGate.reset()
    struggleContrastFrames = 0
    edgeClippedStreak = 0
    publishQualityHint(null)
    frameThrottle.reset()
    lastKnownEvSteps = null
  }

  fun resetControllers() {
    autoFlashController.reset()
    autoExposureController.reset()
    autoZoomController.reset()
    consensusGate.reset()
    frameThrottle.reset()
    struggleContrastFrames = 0
    edgeClippedStreak = 0
    publishQualityHint(null)
    lastKnownTorchState = null
    lastKnownEvSteps = null
  }

  fun close() {
    synchronized(scannerLock) {
      runCatching { oneDFastScanner?.close() }
      runCatching { oneDAnd2DScanner?.close() }
      oneDFastScanner = null
      cachedAllowUnchecked1D = null
      oneDAnd2DScanner = null
    }
  }

  override fun analyze(imageProxy: ImageProxy) {
    val nowMs = SystemClock.elapsedRealtime()
    if (isPaused || !frameThrottle.shouldAnalyze(nowMs)) {
      imageProxy.close()
      return
    }

    val startNs = System.nanoTime()
    if (lastAnalyzedTimestampNs > 0L) {
      val deltaSec = (startNs - lastAnalyzedTimestampNs) / 1_000_000_000f
      if (deltaSec > 0.001f) {
        val instantFps = (1f / deltaSec).coerceIn(0f, 30f)
        smoothedFps = if (smoothedFps == 0f) instantFps else 0.30f * instantFps + 0.70f * smoothedFps
      }
    }
    lastAnalyzedTimestampNs = startNs

    val yPlane = imageProxy.planes.firstOrNull() ?: run {
      imageProxy.close()
      return
    }

    val frameIdx = analyzedFrameCount++
    val configuredMode = formatMode
    val passUses2D = when (configuredMode) {
      BarcodeFormatMode.ONE_D_FAST -> false
      BarcodeFormatMode.ONE_D_AND_2D -> true
      BarcodeFormatMode.AUTO_1D_PRIORITY -> (frameIdx % 3L) == 2L
    }

    val activeScanner = if (passUses2D) getOrCreate2DScanner() else getOrCreate1DScanner(allowUnchecked1DFormats)
    val displayRoi = if (configuredMode == BarcodeFormatMode.ONE_D_FAST) {
      NormalizedRect.ONE_D_FAST_ROI
    } else {
      NormalizedRect.ONE_D_2D_ROI
    }
    val rotationDegrees = imageProxy.imageInfo.rotationDegrees

    val cropRect = try {
      yPlaneProcessor.computeSensorCropRect(imageProxy.width, imageProxy.height, rotationDegrees, displayRoi)
    } catch (_: IllegalArgumentException) {
      imageProxy.close()
      return
    }

    val processed = yPlaneProcessor.processYPlane(
      yBuffer = yPlane.buffer,
      rowStride = yPlane.rowStride,
      pixelStride = yPlane.pixelStride,
      crop = cropRect,
      contrastMode = contrastMode,
      rescueContrastActive = struggleContrastFrames >= 3 && (frameIdx % 2L == 0L),
      invertLuminance = struggleContrastFrames >= 5 && (frameIdx % 4L == 3L),
    )

    frameThrottle.notifyBarcodeSignal(processed.centerEdgeEnergy >= 12, nowMs)

    val desiredTorch = autoFlashController.evaluate(flashMode, processed.meanLuminance, nowMs)
    if (lastKnownTorchState != desiredTorch) {
      lastKnownTorchState = desiredTorch
      onAutoTorchChanged(desiredTorch)
    }

    val desiredEv = autoExposureController.evaluate(
      evMode, manualEvSteps, processed.meanLuminance, processed.clippedHighlightRatio,
      desiredTorch, evMinIndex, evMaxIndex, nowMs,
    )
    if (lastKnownEvSteps != desiredEv) {
      lastKnownEvSteps = desiredEv
      onAdaptiveEvChanged(desiredEv)
    }

    val inputImage = try {
      InputImage.fromByteArray(processed.nv21, processed.width, processed.height, rotationDegrees, InputImage.IMAGE_FORMAT_NV21)
    } catch (_: Throwable) {
      imageProxy.close()
      return
    }

    val orientedWidth = if (rotationDegrees == 90 || rotationDegrees == 270) processed.height else processed.width
    val orientedHeight = if (rotationDegrees == 90 || rotationDegrees == 270) processed.width else processed.height

    var candidateDecodedInPass = false
    var edgeClippedInPass = false
    var observedInFrame: Set<Pair<String, String>> = emptySet()

    activeScanner.process(inputImage)
      .addOnSuccessListener { barcodes ->
        val decodeLatencyMs = ((System.nanoTime() - startNs) / 1_000_000L).coerceAtLeast(1L)
        val decodedNowMs = SystemClock.elapsedRealtime()
        observedInFrame = barcodes.mapNotNull { bc ->
          val raw = bc.rawValue?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
          raw to MlKitBarcodeSelector.formatLabel(bc.format)
        }.toSet()

        val selection = MlKitBarcodeSelector.selectBestBarcode(
          barcodes, orientedWidth / 2.0, orientedHeight / 2.0, orientedWidth, orientedHeight,
          prefer1D = configuredMode != BarcodeFormatMode.ONE_D_AND_2D,
        )
        edgeClippedInPass = selection.hadEdgeClipped1D
        val bestBarcode = selection.barcode
        val rawValue = bestBarcode?.rawValue?.takeIf { it.isNotBlank() }
        if (bestBarcode != null && rawValue != null) {
          candidateDecodedInPass = true
          struggleContrastFrames = 0
          edgeClippedStreak = 0
          val formatStr = MlKitBarcodeSelector.formatLabel(bestBarcode.format)
          val consensus = consensusGate.submit(rawValue, formatStr, decodedNowMs, bypassConsensus)
          if (consensus.accepted) {
            publishQualityHint(null)
            frameThrottle.clearBurst()
            onBarcodeDetected(DetectedBarcode(rawValue, formatStr, decodeLatencyMs))
          } else if (consensus.rejectedTooShort) {
            publishQualityHint("Hold steady - partial barcode too short")
          }
        }
      }
      .addOnCompleteListener {
        val elapsedMs = ((System.nanoTime() - startNs) / 1_000_000L).coerceAtLeast(1L)
        val completeNow = SystemClock.elapsedRealtime()
        onFrameBarcodesObserved(observedInFrame, completeNow)

        if (!candidateDecodedInPass && edgeClippedInPass) {
          edgeClippedStreak++
          if (edgeClippedStreak >= 2) publishQualityHint("Center full barcode inside brackets")
        } else if (!candidateDecodedInPass && processed.centerEdgeEnergy < 10) {
          edgeClippedStreak = 0
          publishQualityHint(null)
        }

        struggleContrastFrames = if (!candidateDecodedInPass && processed.centerEdgeEnergy >= 14) {
          (struggleContrastFrames + 1).coerceAtMost(20)
        } else 0

        autoZoomController.evaluate(
          autoZoomEnabled, currentZoomRatio, minZoomRatio, maxZoomRatio, defaultLaunchZoom,
          processed.centerEdgeEnergy, candidateDecodedInPass, completeNow,
        )?.let { onAutoZoomRequested(it) }

        if (completeNow - lastTelemetryPublishMs >= 160L) {
          lastTelemetryPublishMs = completeNow
          onTelemetryUpdated(
            TelemetryState(
              decodeLatencyMs = elapsedMs,
              fps = smoothedFps,
              meanLuminance = autoFlashController.smoothedLuminance.toFloat(),
              dynamicRange = processed.dynamicRange,
              edgeEnergyCount = processed.centerEdgeEnergy,
              autoTorchActive = desiredTorch,
              autoContrastActive = processed.contrastApplied,
              autoContrastGain = processed.contrastGain,
              adaptiveEvSteps = desiredEv,
              autoZoomActive = autoZoomEnabled && currentZoomRatio > defaultLaunchZoom + 0.15f,
              burstModeActive = frameThrottle.isBurstActive(completeNow),
            ),
          )
        }
        imageProxy.close()
      }
  }

  private fun publishQualityHint(hint: String?) {
    if (lastQualityHint != hint) {
      lastQualityHint = hint
      onScanQualityHint(hint)
    }
  }

  private fun getOrCreate1DScanner(includeUnchecked: Boolean): BarcodeScanner = synchronized(scannerLock) {
    if (oneDFastScanner != null && cachedAllowUnchecked1D == includeUnchecked) return oneDFastScanner!!
    runCatching { oneDFastScanner?.close() }
    cachedAllowUnchecked1D = includeUnchecked
    return MlKitBarcodeSelector.create1DScanner(includeUnchecked).also { oneDFastScanner = it }
  }

  private fun getOrCreate2DScanner(): BarcodeScanner = synchronized(scannerLock) {
    oneDAnd2DScanner ?: MlKitBarcodeSelector.create2DScanner().also { oneDAnd2DScanner = it }
  }
}
