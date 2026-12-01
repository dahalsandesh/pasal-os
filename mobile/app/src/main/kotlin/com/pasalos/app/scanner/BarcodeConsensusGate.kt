package com.pasalos.app.scanner

data class ConsensusResult(
  val accepted: Boolean,
  val hits: Int,
  val requiredHits: Int,
  val rejectedTooShort: Boolean = false,
)

/**
 * Multi-frame hardware-scanner consensus gate eliminating partial-crop misreads on
 * motion-blurred or unchecked 1D symbologies (requiring 2 hits on checksummed formats
 * and 3 hits >= 4 chars on unchecked formats like ITF / Code-39).
 */
class BarcodeConsensusGate(
  private val strongRequiredHits: Int = 2,
  private val weakRequiredHits: Int = 3,
  private val strongWindowMs: Long = 650L,
  private val weakWindowMs: Long = 850L,
) {
  private data class Sample(val code: String, val format: String, val timestampMs: Long)

  private val recentSamples = ArrayList<Sample>(8)

  @Synchronized
  fun submit(
    code: String,
    format: String,
    nowMs: Long,
    bypass: Boolean = false,
  ): ConsensusResult {
    val normalized = code.trim()
    if (normalized.isEmpty()) {
      return ConsensusResult(accepted = false, hits = 0, requiredHits = strongRequiredHits)
    }

    if (bypass) {
      reset()
      return ConsensusResult(accepted = true, hits = 1, requiredHits = 1)
    }

    val isWeakFormat = format in WEAK_1D_FORMATS
    if (isWeakFormat && normalized.length < MIN_WEAK_1D_LENGTH) {
      return ConsensusResult(
        accepted = false,
        hits = 0,
        requiredHits = weakRequiredHits,
        rejectedTooShort = true,
      )
    }

    val shortNumeric1D = format !in TWO_D_FORMATS && normalized.length < 6
    val required = if (isWeakFormat || shortNumeric1D) weakRequiredHits else strongRequiredHits
    val windowMs = if (isWeakFormat || shortNumeric1D) weakWindowMs else strongWindowMs

    pruneExpired(nowMs, maxOf(strongWindowMs, weakWindowMs))
    recentSamples.add(Sample(code = normalized, format = format, timestampMs = nowMs))
    if (recentSamples.size > MAX_RECENT_SAMPLES) recentSamples.removeAt(0)

    var hits = 0
    for (sample in recentSamples) {
      if ((nowMs - sample.timestampMs) <= windowMs && sample.code == normalized && sample.format == format) {
        hits++
      }
    }

    return if (hits >= required) {
      recentSamples.clear()
      ConsensusResult(accepted = true, hits = hits, requiredHits = required)
    } else {
      ConsensusResult(accepted = false, hits = hits, requiredHits = required)
    }
  }

  @Synchronized
  fun reset() {
    recentSamples.clear()
  }

  private fun pruneExpired(nowMs: Long, maxWindowMs: Long) {
    val iter = recentSamples.iterator()
    while (iter.hasNext()) {
      val item = iter.next()
      if ((nowMs - item.timestampMs) > maxWindowMs || item.timestampMs > nowMs + 1000L) {
        iter.remove()
      }
    }
  }

  companion object {
    private const val MAX_RECENT_SAMPLES = 8
    private const val MIN_WEAK_1D_LENGTH = 4
    private val WEAK_1D_FORMATS = setOf("ITF", "CODE-39", "CODE-93", "CODABAR", "BARCODE")
    private val TWO_D_FORMATS = setOf("QR", "DATA MATRIX", "PDF417", "AZTEC")
  }
}
