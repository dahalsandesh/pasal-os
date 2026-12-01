package com.pasalos.app.scanner

import com.pasalos.app.model.ContrastMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer

class YPlaneProcessorTest {

  @Test
  fun computeSensorCropRect_keepsEvenAlignedDimensions() {
    val processor = YPlaneProcessor()
    val crop = processor.computeSensorCropRect(1280, 720, 90, NormalizedRect.ONE_D_FAST_ROI)
    assertEquals(0, crop.left % 2)
    assertEquals(0, crop.top % 2)
    assertEquals(0, crop.width % 2)
    assertEquals(0, crop.height % 2)
    assertTrue(crop.width >= 32 && crop.height >= 32)
  }

  @Test
  fun processYPlane_appliesContrastRescueOnFlatDarkInput() {
    val processor = YPlaneProcessor()
    val w = 64
    val h = 64
    val bytes = ByteArray(w * h) { idx -> if ((idx % 4) < 2) 30 else 65 }
    val processed = processor.processYPlane(
      yBuffer = ByteBuffer.wrap(bytes),
      rowStride = w,
      pixelStride = 1,
      crop = SensorCropRect(0, 0, w, h),
      contrastMode = ContrastMode.AUTO,
      rescueContrastActive = false,
    )
    assertTrue(processed.contrastApplied)
    assertEquals(w * h + (w * h) / 2, processed.nv21.size)
  }
}
