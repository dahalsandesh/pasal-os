package com.pasalos.app.ui.components

import android.os.SystemClock
import android.util.Size
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceOrientedMeteringPointFactory
import androidx.camera.core.UseCaseGroup
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.pasalos.app.model.BarcodeFormatMode
import com.pasalos.app.model.CameraCapabilities
import com.pasalos.app.model.CameraPowerProfile
import com.pasalos.app.model.ContrastMode
import com.pasalos.app.model.FlashMode
import com.pasalos.app.model.TelemetryState
import com.pasalos.app.scanner.BarcodeAnalyzer
import com.pasalos.app.scanner.DetectedBarcode
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.math.abs

/**
 * CameraX live barcode surface hosting the LumaScan v0.6.0 analyzer, pinch zoom,
 * tap-to-focus metering, standby hardware unbinding, and adaptive torch/EV loops.
 */
@Composable
fun CameraScannerViewport(
  modifier: Modifier = Modifier,
  desiredZoomRatio: Float,
  manualZoomNonce: Long,
  cameraPowerProfile: CameraPowerProfile,
  flashMode: FlashMode,
  contrastMode: ContrastMode,
  capabilities: CameraCapabilities,
  barcodeFormatMode: BarcodeFormatMode,
  isHoldLocked: Boolean,
  isAnalysisPaused: Boolean,
  isCameraUnbound: Boolean,
  focusTriggerNonce: Long,
  resetItemNonce: Long,
  desiredEvIndex: Int,
  onManualZoomChanged: (Float) -> Unit,
  onAutoZoomRequested: (Float) -> Unit,
  onCapabilitiesResolved: (CameraCapabilities) -> Unit,
  onBarcodeDetected: (DetectedBarcode) -> Unit,
  onFrameBarcodesObserved: (Set<Pair<String, String>>, Long) -> Unit,
  onTelemetryUpdated: (TelemetryState) -> Unit,
  onAdaptiveEvChanged: (Int) -> Unit,
  onScanQualityHint: (String?) -> Unit,
  onTapFocus: (Offset) -> Unit,
  onTapWhileHold: () -> Unit,
) {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  val viewConfig = LocalViewConfiguration.current

  val currentOnBarcodeDetected by rememberUpdatedState(onBarcodeDetected)
  val currentOnFrameBarcodes by rememberUpdatedState(onFrameBarcodesObserved)
  val currentOnTelemetryUpdated by rememberUpdatedState(onTelemetryUpdated)
  val currentOnAdaptiveEvChanged by rememberUpdatedState(onAdaptiveEvChanged)
  val currentOnScanQualityHint by rememberUpdatedState(onScanQualityHint)
  val currentOnManualZoomChanged by rememberUpdatedState(onManualZoomChanged)
  val currentOnAutoZoomRequested by rememberUpdatedState(onAutoZoomRequested)
  val currentOnCapabilities by rememberUpdatedState(onCapabilitiesResolved)
  val currentOnTapFocus by rememberUpdatedState(onTapFocus)
  val currentOnTapWhileHold by rememberUpdatedState(onTapWhileHold)
  val currentDesiredZoom by rememberUpdatedState(desiredZoomRatio)
  val currentIsHoldLocked by rememberUpdatedState(isHoldLocked)
  val currentIsAnalysisPaused by rememberUpdatedState(isAnalysisPaused)

  val analyzerExecutor = remember { Executors.newSingleThreadExecutor() }
  val mainExecutor = remember(context) { ContextCompat.getMainExecutor(context) }

  var boundCamera by remember { mutableStateOf<Camera?>(null) }
  var cameraProviderRef by remember { mutableStateOf<ProcessCameraProvider?>(null) }
  var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
  var imageAnalysisRef by remember { mutableStateOf<ImageAnalysis?>(null) }
  var torchRequested by remember { mutableStateOf(false) }

  val analyzer = remember {
    BarcodeAnalyzer(
      onBarcodeDetected = { detected -> mainExecutor.execute { currentOnBarcodeDetected(detected) } },
      onFrameBarcodesObserved = { observed, nowMs -> currentOnFrameBarcodes(observed, nowMs) },
      onTelemetryUpdated = { t -> mainExecutor.execute { currentOnTelemetryUpdated(t) } },
      onAutoTorchChanged = { active -> mainExecutor.execute { torchRequested = active } },
      onAdaptiveEvChanged = { steps -> mainExecutor.execute { currentOnAdaptiveEvChanged(steps) } },
      onAutoZoomRequested = { nextZoom -> mainExecutor.execute { currentOnAutoZoomRequested(nextZoom) } },
      onScanQualityHint = { hint -> mainExecutor.execute { currentOnScanQualityHint(hint) } },
    )
  }

  LaunchedEffect(barcodeFormatMode) { analyzer.formatMode = barcodeFormatMode }
  LaunchedEffect(contrastMode) { analyzer.contrastMode = contrastMode }
  LaunchedEffect(cameraPowerProfile) { analyzer.cameraPowerProfile = cameraPowerProfile }
  LaunchedEffect(flashMode) { analyzer.flashMode = flashMode }
  LaunchedEffect(capabilities.evMinIndex, capabilities.evMaxIndex) {
    analyzer.evMinIndex = capabilities.evMinIndex
    analyzer.evMaxIndex = capabilities.evMaxIndex
  }
  LaunchedEffect(desiredZoomRatio, capabilities.minZoomRatio, capabilities.maxZoomRatio) {
    analyzer.currentZoomRatio = desiredZoomRatio
    analyzer.minZoomRatio = capabilities.minZoomRatio
    analyzer.maxZoomRatio = capabilities.maxZoomRatio
  }
  LaunchedEffect(manualZoomNonce) { if (manualZoomNonce > 0L) analyzer.notifyManualZoom() }
  LaunchedEffect(resetItemNonce) { if (resetItemNonce > 0L) analyzer.resetForNextItem() }

  LaunchedEffect(previewViewRef, cameraProviderRef, isCameraUnbound, lifecycleOwner) {
    val provider = cameraProviderRef ?: return@LaunchedEffect
    val previewView = previewViewRef ?: return@LaunchedEffect

    if (isCameraUnbound) {
      runCatching {
        imageAnalysisRef?.clearAnalyzer()
        analyzer.isPaused = true
        analyzer.resetControllers()
        torchRequested = false
        boundCamera?.cameraControl?.enableTorch(false)
        provider.unbindAll()
      }
      boundCamera = null
      imageAnalysisRef = null
      return@LaunchedEffect
    }

    val session = bindCameraSession(
      provider, lifecycleOwner, previewView, analyzer, analyzerExecutor,
      attachAnalyzerImmediately = !currentIsAnalysisPaused,
      initialZoom = currentDesiredZoom,
      onCapabilities = currentOnCapabilities,
    )
    boundCamera = session?.camera
    imageAnalysisRef = session?.imageAnalysis
  }

  LaunchedEffect(imageAnalysisRef, isAnalysisPaused, isCameraUnbound) {
    val analysis = imageAnalysisRef ?: return@LaunchedEffect
    if (isAnalysisPaused || isCameraUnbound) {
      analyzer.isPaused = true
      analysis.clearAnalyzer()
    } else {
      analyzer.isPaused = false
      analysis.setAnalyzer(analyzerExecutor, analyzer)
    }
  }

  LaunchedEffect(boundCamera, torchRequested, isAnalysisPaused, isCameraUnbound) {
    val cam = boundCamera ?: return@LaunchedEffect
    if (cam.cameraInfo.hasFlashUnit()) {
      cam.cameraControl.enableTorch(torchRequested && !isAnalysisPaused && !isCameraUnbound)
    }
  }

  LaunchedEffect(boundCamera, focusTriggerNonce) {
    val cam = boundCamera ?: return@LaunchedEffect
    if (focusTriggerNonce > 0L) triggerCenterFocus(cam, previewViewRef)
  }

  LaunchedEffect(boundCamera, desiredEvIndex) {
    val cam = boundCamera ?: return@LaunchedEffect
    val exp = cam.cameraInfo.exposureState
    if (exp.isExposureCompensationSupported) {
      cam.cameraControl.setExposureCompensationIndex(
        desiredEvIndex.coerceIn(exp.exposureCompensationRange.lower, exp.exposureCompensationRange.upper),
      )
    }
  }

  LaunchedEffect(boundCamera, desiredZoomRatio) {
    val cam = boundCamera ?: return@LaunchedEffect
    val zoomState = cam.cameraInfo.zoomState.value
    val minZ = zoomState?.minZoomRatio ?: 1.0f
    val maxZ = zoomState?.maxZoomRatio ?: 4.0f
    cam.cameraControl.setZoomRatio(desiredZoomRatio.coerceIn(minZ, maxZ))
  }

  DisposableEffect(lifecycleOwner, boundCamera) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_PAUSE, Lifecycle.Event.ON_STOP -> {
          analyzer.isPaused = true
          imageAnalysisRef?.clearAnalyzer()
          boundCamera?.cameraControl?.enableTorch(false)
        }
        Lifecycle.Event.ON_RESUME -> {
          val paused = currentIsAnalysisPaused
          analyzer.isPaused = paused
          if (!paused) imageAnalysisRef?.setAnalyzer(analyzerExecutor, analyzer)
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
  }

  DisposableEffect(Unit) {
    onDispose { analyzer.close(); analyzerExecutor.shutdown() }
  }

  Box(
    modifier = modifier.fillMaxSize().pointerInput(boundCamera, previewViewRef) {
      awaitEachGesture {
        val firstDown = awaitFirstDown(requireUnconsumed = false)
        val downPosition = firstDown.position
        val downTimeMs = SystemClock.elapsedRealtime()
        var hasPinchZoomed = false
        var maxDist = 0f

        while (true) {
          val event = awaitPointerEvent()
          val pressed = event.changes.count { it.pressed }
          if (pressed >= 2) {
            val zChange = event.calculateZoom()
            if (abs(zChange - 1f) > 0.004f) {
              hasPinchZoomed = true
              val zoomState = boundCamera?.cameraInfo?.zoomState?.value
              val nextZoom = (currentDesiredZoom * zChange).coerceIn(zoomState?.minZoomRatio ?: 1f, zoomState?.maxZoomRatio ?: 4f)
              analyzer.notifyManualZoom()
              currentOnManualZoomChanged(nextZoom)
            }
            event.changes.forEach { it.consume() }
          } else if (pressed == 1) {
            maxDist = maxOf(maxDist, (event.changes.first().position - downPosition).getDistance())
          } else {
            if (!hasPinchZoomed && maxDist <= viewConfig.touchSlop && (SystemClock.elapsedRealtime() - downTimeMs) < 360L) {
              if (currentIsHoldLocked) currentOnTapWhileHold()
              else {
                val cam = boundCamera
                val pv = previewViewRef
                if (cam != null && pv != null) {
                  val pt = pv.meteringPointFactory.createPoint(downPosition.x, downPosition.y)
                  cam.cameraControl.startFocusAndMetering(
                    FocusMeteringAction.Builder(pt, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
                      .setAutoCancelDuration(4, TimeUnit.SECONDS).build(),
                  )
                  currentOnTapFocus(downPosition)
                }
              }
            }
            break
          }
        }
      }
    },
  ) {
    AndroidView(
      modifier = Modifier.fillMaxSize(),
      factory = { ctx ->
        PreviewView(ctx).apply {
          implementationMode = PreviewView.ImplementationMode.COMPATIBLE
          scaleType = PreviewView.ScaleType.FILL_CENTER
          post { previewViewRef = this }
          val future = ProcessCameraProvider.getInstance(ctx)
          future.addListener({ cameraProviderRef = runCatching { future.get() }.getOrNull() }, mainExecutor)
        }
      },
      onRelease = { runCatching { cameraProviderRef?.unbindAll() } },
    )
  }
}

private data class BoundCameraSession(val camera: Camera, val imageAnalysis: ImageAnalysis)

private fun bindCameraSession(
  cameraProvider: ProcessCameraProvider,
  lifecycleOwner: LifecycleOwner,
  previewView: PreviewView,
  analyzer: ImageAnalysis.Analyzer,
  analyzerExecutor: java.util.concurrent.Executor,
  attachAnalyzerImmediately: Boolean,
  initialZoom: Float,
  onCapabilities: (CameraCapabilities) -> Unit,
): BoundCameraSession? {
  val analysisRes = ResolutionSelector.Builder()
    .setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
    .build()
  val previewRes = ResolutionSelector.Builder()
    .setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
    .build()
  val preview = Preview.Builder().setResolutionSelector(previewRes).build()
    .also { it.surfaceProvider = previewView.surfaceProvider }
  val imageAnalysis = ImageAnalysis.Builder()
    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
    .setResolutionSelector(analysisRes).build().also {
      if (attachAnalyzerImmediately) it.setAnalyzer(analyzerExecutor, analyzer)
    }

  return runCatching {
    cameraProvider.unbindAll()
    val viewPort = if (previewView.width > 0 && previewView.height > 0) previewView.viewPort else null
    val camera = if (viewPort != null) {
      cameraProvider.bindToLifecycle(
        lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA,
        UseCaseGroup.Builder().setViewPort(viewPort).addUseCase(preview).addUseCase(imageAnalysis).build(),
      )
    } else {
      cameraProvider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, imageAnalysis)
    }

    val exp = camera.cameraInfo.exposureState
    val zoomVal = camera.cameraInfo.zoomState.value
    val minZ = zoomVal?.minZoomRatio ?: 1.0f
    val maxZ = zoomVal?.maxZoomRatio ?: 4.0f
    val safeZoom = initialZoom.coerceIn(minZ, maxZ)
    camera.cameraControl.setZoomRatio(safeZoom)

    onCapabilities(
      CameraCapabilities(
        minZoomRatio = minZ, maxZoomRatio = maxZ, currentZoomRatio = safeZoom,
        hasFlashUnit = camera.cameraInfo.hasFlashUnit(),
        evSupported = exp.isExposureCompensationSupported,
        evMinIndex = exp.exposureCompensationRange.lower, evMaxIndex = exp.exposureCompensationRange.upper,
        evStep = exp.exposureCompensationStep.toFloat(), activeEvIndex = exp.exposureCompensationIndex,
      ),
    )
    triggerCenterFocus(camera, previewView)
    BoundCameraSession(camera, imageAnalysis)
  }.getOrNull()
}

private fun triggerCenterFocus(camera: Camera, previewView: PreviewView?) {
  val factory = if (previewView != null && previewView.width > 0 && previewView.height > 0) {
    previewView.meteringPointFactory
  } else SurfaceOrientedMeteringPointFactory(1f, 1f)
  val point = if (previewView != null && previewView.width > 0 && previewView.height > 0) {
    factory.createPoint(previewView.width / 2f, previewView.height / 2f)
  } else factory.createPoint(0.5f, 0.5f)
  camera.cameraControl.startFocusAndMetering(
    FocusMeteringAction.Builder(point, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
      .setAutoCancelDuration(3, TimeUnit.SECONDS).build(),
  )
}
