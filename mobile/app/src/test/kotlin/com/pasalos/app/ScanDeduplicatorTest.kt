package com.pasalos.app.scanner

import com.pasalos.app.model.DuplicateGateMode
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ScanDeduplicatorTest {

  @Test
  fun sceneClearBlocksSameItemUntilAbsentFramesPass() {
    val dedup = ScanDeduplicator(
      initialGateMode = DuplicateGateMode.SCENE_CLEAR,
      requiredAbsentFrames = 3,
      minClearDurationMs = 300L,
    )
    assertTrue(dedup.shouldAccept("8901491101837", "EAN-13", 1000L))
    assertFalse(dedup.shouldAccept("8901491101837", "EAN-13", 1200L))

    dedup.notifyFrameBarcodes(emptySet(), 1250L)
    dedup.notifyFrameBarcodes(emptySet(), 1320L)
    dedup.notifyFrameBarcodes(emptySet(), 1450L)

    assertTrue(dedup.shouldAccept("8901491101837", "EAN-13", 1500L))
  }
}
