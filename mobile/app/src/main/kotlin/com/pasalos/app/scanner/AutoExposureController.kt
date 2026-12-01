package com.pasalos.app.scanner

import com.pasalos.app.model.EvMode

/**
 * Adaptive Exposure Compensation controller reducing specular glare on glossy wrappers
 * and restoring baseline exposure smoothly between items.
 */
class AutoExposureController(
  private val adjustCooldownMs: Long = 900L,
) {
  var currentEvSteps: Int = 0
    private set

  private var lastAdjustMs: Long = -1L

  fun evaluate(
    evMode: EvMode,
    manualEvSteps: Int,
    meanLuminance: Double,
    clippedHighlightRatio: Double,
    isTorchActive: Boolean,
    minEv: Int,
    maxEv: Int,
    nowMs: Long,
  ): Int {
    if (minEv >= maxEv) {
      currentEvSteps = 0
      return 0
    }
    if (evMode == EvMode.MANUAL) {
      currentEvSteps = manualEvSteps.coerceIn(minEv, maxEv)
      return currentEvSteps
    }
    if (lastAdjustMs >= 0L && (nowMs - lastAdjustMs) < adjustCooldownMs) {
      return currentEvSteps.coerceIn(minEv, maxEv)
    }

    val safeMin = maxOf(minEv, -3)
    val safeMax = minOf(maxEv, 2)
    var nextEv = currentEvSteps.coerceIn(safeMin, safeMax)

    val glare = clippedHighlightRatio >= 0.12 || (isTorchActive && meanLuminance > 152.0) || meanLuminance > 188.0
    val tooDim = !isTorchActive && meanLuminance < 44.0 && clippedHighlightRatio < 0.03
    val healthy = meanLuminance in 60.0..152.0 && clippedHighlightRatio < 0.07

    when {
      glare && nextEv > safeMin -> { nextEv -= 1; lastAdjustMs = nowMs }
      tooDim && nextEv < safeMax -> { nextEv += 1; lastAdjustMs = nowMs }
      healthy -> {
        val baseline = (if (isTorchActive) -1 else 0).coerceIn(safeMin, safeMax)
        if (nextEv < baseline) { nextEv += 1; lastAdjustMs = nowMs }
        else if (nextEv > baseline) { nextEv -= 1; lastAdjustMs = nowMs }
      }
    }

    currentEvSteps = nextEv
    return currentEvSteps
  }

  fun resetToBaseline(isTorchActive: Boolean, minEv: Int, maxEv: Int) {
    currentEvSteps = if (minEv >= maxEv) 0 else (if (isTorchActive) -1 else 0).coerceIn(minEv, maxEv)
    lastAdjustMs = -1L
  }

  fun reset() {
    currentEvSteps = 0
    lastAdjustMs = -1L
  }
}
