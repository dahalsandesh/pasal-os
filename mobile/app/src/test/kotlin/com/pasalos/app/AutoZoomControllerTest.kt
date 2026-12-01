package com.pasalos.app.scanner

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AutoZoomControllerTest {

  @Test
  fun stepsUpAfterStruggleFramesThenResetsAfterDecode() {
    val zoom = AutoZoomController(minStruggleFrames = 3, postDecodeResetMs = 500L)
    assertNull(zoom.evaluate(true, 1.5f, 1.0f, 4.0f, 1.5f, 25, false, 100L))
    assertNull(zoom.evaluate(true, 1.5f, 1.0f, 4.0f, 1.5f, 25, false, 200L))
    val raised = zoom.evaluate(true, 1.5f, 1.0f, 4.0f, 1.5f, 25, false, 300L)
    assertNotNull(raised)
    assertTrue(raised!! > 1.8f)

    assertNull(zoom.evaluate(true, raised, 1.0f, 4.0f, 1.5f, 10, true, 400L))
    val resetZoom = zoom.evaluate(true, raised, 1.0f, 4.0f, 1.5f, 2, false, 1000L)
    assertEquals(1.5f, resetZoom!!, 0.01f)
  }
}
