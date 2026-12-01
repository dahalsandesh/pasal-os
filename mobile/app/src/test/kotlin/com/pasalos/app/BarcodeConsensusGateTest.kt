package com.pasalos.app.scanner

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BarcodeConsensusGateTest {

  @Test
  fun strongFormatRequiresTwoMatchingReadsInsideWindow() {
    val gate = BarcodeConsensusGate()
    assertFalse(gate.submit("8901491101837", "EAN-13", 100L).accepted)
    assertTrue(gate.submit("8901491101837", "EAN-13", 210L).accepted)
  }

  @Test
  fun weakFormatRejectsShortPartialCropAndRequiresThreeReads() {
    val gate = BarcodeConsensusGate()
    val shortRes = gate.submit("123", "ITF", 100L)
    assertFalse(shortRes.accepted)
    assertTrue(shortRes.rejectedTooShort)

    assertFalse(gate.submit("123456", "ITF", 200L).accepted)
    assertFalse(gate.submit("123456", "ITF", 300L).accepted)
    assertTrue(gate.submit("123456", "ITF", 400L).accepted)
  }
}
