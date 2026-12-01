package com.pasalos.app.scanner

/**
 * Adaptive frame throttle conserving battery (~9 FPS idle) while accelerating into a
 * burst window (~18 FPS) as soon as dense barcode bars enter the viewfinder.
 */
class FrameThrottle(
  private var idleIntervalMs: Long = 115L,
  private var burstIntervalMs: Long = 55L,
  private val burstDurationMs: Long = 1400L,
) {
  private var lastAcceptedMs: Long = -1L
  private var burstUntilMs: Long = -1L

  fun updateIntervals(idleMs: Long, burstMs: Long) {
    idleIntervalMs = idleMs.coerceAtLeast(30L)
    burstIntervalMs = burstMs.coerceAtLeast(25L)
  }

  fun isBurstActive(nowMs: Long): Boolean = burstUntilMs > nowMs

  fun notifyBarcodeSignal(hasBarcodeEdges: Boolean, nowMs: Long) {
    if (hasBarcodeEdges) burstUntilMs = nowMs + burstDurationMs
  }

  fun clearBurst() {
    burstUntilMs = -1L
  }

  fun shouldAnalyze(nowMs: Long): Boolean {
    val requiredInterval = if (isBurstActive(nowMs)) burstIntervalMs else idleIntervalMs
    if (lastAcceptedMs < 0L || (nowMs - lastAcceptedMs) >= requiredInterval) {
      lastAcceptedMs = nowMs
      return true
    }
    return false
  }

  fun reset() {
    lastAcceptedMs = -1L
    burstUntilMs = -1L
  }
}
