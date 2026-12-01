package com.pasalos.app.scanner

import com.pasalos.app.model.FlashMode

/**
 * Hysteresis-stabilized auto-torch controller keeping torch off during normal lighting
 * and turning it on only in genuinely dark stockroom or evening conditions.
 */
class AutoFlashController(
  private val darkThreshold: Double = 42.0,
  private val brightThreshold: Double = 138.0,
  private val sampleIntervalMs: Long = 500L,
  private val switchCooldownMs: Long = 2200L,
  private val emaAlpha: Double = 0.35,
) {
  var smoothedLuminance: Double = 128.0
    private set

  var isTorchActive: Boolean = false
    private set

  private var lastSampleTimestampMs: Long = -1L
  private var lastSwitchTimestampMs: Long = -1L
  private var hasInitializedEma: Boolean = false

  fun evaluate(flashMode: FlashMode, rawLuminance: Double, nowMs: Long): Boolean {
    return when (flashMode) {
      FlashMode.ON -> {
        if (!isTorchActive) { isTorchActive = true; lastSwitchTimestampMs = nowMs }
        true
      }
      FlashMode.OFF -> {
        if (isTorchActive) { isTorchActive = false; lastSwitchTimestampMs = nowMs }
        false
      }
      FlashMode.AUTO -> {
        if (lastSampleTimestampMs >= 0L && (nowMs - lastSampleTimestampMs) < sampleIntervalMs) {
          return isTorchActive
        }
        lastSampleTimestampMs = nowMs
        val clampedLuma = rawLuminance.coerceIn(0.0, 255.0)
        smoothedLuminance = if (!hasInitializedEma) {
          hasInitializedEma = true
          clampedLuma
        } else {
          emaAlpha * clampedLuma + (1.0 - emaAlpha) * smoothedLuminance
        }

        val canSwitch = lastSwitchTimestampMs < 0L || (nowMs - lastSwitchTimestampMs) >= switchCooldownMs
        if (!canSwitch) return isTorchActive

        if (!isTorchActive && smoothedLuminance <= darkThreshold) {
          isTorchActive = true; lastSwitchTimestampMs = nowMs
        } else if (isTorchActive && smoothedLuminance >= brightThreshold) {
          isTorchActive = false; lastSwitchTimestampMs = nowMs
        }
        isTorchActive
      }
    }
  }

  fun reset() {
    smoothedLuminance = 128.0
    isTorchActive = false
    lastSampleTimestampMs = -1L
    lastSwitchTimestampMs = -1L
    hasInitializedEma = false
  }
}
