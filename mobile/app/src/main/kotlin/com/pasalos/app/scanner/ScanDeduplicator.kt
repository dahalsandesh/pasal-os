package com.pasalos.app.scanner

import com.pasalos.app.model.DuplicateGateMode

/**
 * Duplicate scanner latch preventing accidental rapid double-scans while an item
 * sits inside the camera reticle (SCENE_CLEAR) or honoring timed batch cooldowns.
 */
class ScanDeduplicator(
  initialCooldownMs: Long = 1800L,
  initialGateMode: DuplicateGateMode = DuplicateGateMode.SCENE_CLEAR,
  private val requiredAbsentFrames: Int = 4,
  private val minClearDurationMs: Long = 450L,
) {
  @Volatile
  var cooldownMs: Long = initialCooldownMs.coerceAtLeast(0L)
    private set

  @Volatile
  var gateMode: DuplicateGateMode = initialGateMode
    private set

  private var lastCode: String? = null
  private var lastFormat: String? = null
  private var lastAcceptedAtMs: Long = -1L
  private var lastSeenLatchedAtMs: Long = -1L
  private var absentFrameCount: Int = 0

  @Synchronized
  fun updateConfig(newCooldownMs: Long, newGateMode: DuplicateGateMode) {
    cooldownMs = newCooldownMs.coerceAtLeast(0L)
    if (gateMode != newGateMode) {
      gateMode = newGateMode
      absentFrameCount = 0
    }
  }

  @Synchronized
  fun notifyFrameBarcodes(seenBarcodes: Set<Pair<String, String>>, nowMs: Long) {
    val activeCode = lastCode ?: return
    val activeFormat = lastFormat ?: return
    if (gateMode != DuplicateGateMode.SCENE_CLEAR) return

    if (seenBarcodes.contains(activeCode to activeFormat)) {
      absentFrameCount = 0
      lastSeenLatchedAtMs = nowMs
    } else {
      absentFrameCount++
      if (absentFrameCount >= requiredAbsentFrames &&
        lastSeenLatchedAtMs >= 0L &&
        (nowMs - lastSeenLatchedAtMs) >= minClearDurationMs
      ) {
        reset()
      }
    }
  }

  @Synchronized
  fun shouldAccept(code: String, format: String, nowMs: Long): Boolean {
    if (code.isBlank()) return false

    if (code == lastCode && format == lastFormat) {
      when (gateMode) {
        DuplicateGateMode.SCENE_CLEAR -> return false
        DuplicateGateMode.TIMED_COOLDOWN -> {
          if (lastAcceptedAtMs >= 0L && (nowMs - lastAcceptedAtMs) < cooldownMs) return false
        }
      }
    }

    lastCode = code
    lastFormat = format
    lastAcceptedAtMs = nowMs
    lastSeenLatchedAtMs = nowMs
    absentFrameCount = 0
    return true
  }

  @Synchronized
  fun reset() {
    lastCode = null
    lastFormat = null
    lastAcceptedAtMs = -1L
    lastSeenLatchedAtMs = -1L
    absentFrameCount = 0
  }
}
