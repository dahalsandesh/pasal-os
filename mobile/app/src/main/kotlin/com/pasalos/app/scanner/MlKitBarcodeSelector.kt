package com.pasalos.app.scanner

import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import kotlin.math.hypot

data class BarcodeSelection(
  val barcode: Barcode?,
  val hadEdgeClipped1D: Boolean,
)

/**
 * Helper managing reusable bundled ML Kit barcode clients and safe retail 1D boundary
 * selection (rejecting partial bar-cropped reads near frame margins).
 */
internal object MlKitBarcodeSelector {

  fun create1DScanner(includeUnchecked: Boolean): BarcodeScanner {
    val builder = BarcodeScannerOptions.Builder()
    if (includeUnchecked) {
      builder.setBarcodeFormats(
        Barcode.FORMAT_EAN_13,
        Barcode.FORMAT_EAN_8,
        Barcode.FORMAT_UPC_A,
        Barcode.FORMAT_UPC_E,
        Barcode.FORMAT_CODE_128,
        Barcode.FORMAT_CODE_39,
        Barcode.FORMAT_CODE_93,
        Barcode.FORMAT_ITF,
        Barcode.FORMAT_CODABAR,
      )
    } else {
      builder.setBarcodeFormats(
        Barcode.FORMAT_EAN_13,
        Barcode.FORMAT_EAN_8,
        Barcode.FORMAT_UPC_A,
        Barcode.FORMAT_UPC_E,
        Barcode.FORMAT_CODE_128,
      )
    }
    return BarcodeScanning.getClient(builder.build())
  }

  fun create2DScanner(): BarcodeScanner {
    return BarcodeScanning.getClient(
      BarcodeScannerOptions.Builder()
        .setBarcodeFormats(
          Barcode.FORMAT_EAN_13,
          Barcode.FORMAT_EAN_8,
          Barcode.FORMAT_UPC_A,
          Barcode.FORMAT_UPC_E,
          Barcode.FORMAT_CODE_128,
          Barcode.FORMAT_CODE_39,
          Barcode.FORMAT_CODE_93,
          Barcode.FORMAT_ITF,
          Barcode.FORMAT_CODABAR,
          Barcode.FORMAT_QR_CODE,
          Barcode.FORMAT_DATA_MATRIX,
          Barcode.FORMAT_PDF417,
          Barcode.FORMAT_AZTEC,
        )
        .build(),
    )
  }

  fun selectBestBarcode(
    barcodes: List<Barcode>,
    centerX: Double,
    centerY: Double,
    orientedWidth: Int,
    orientedHeight: Int,
    prefer1D: Boolean,
  ): BarcodeSelection {
    val nonBlank = barcodes.filter { !it.rawValue.isNullOrBlank() }
    if (nonBlank.isEmpty()) return BarcodeSelection(null, hadEdgeClipped1D = false)

    var clipped1D = false
    val unclipped = nonBlank.filter { barcode ->
      if (!is1DRetailFormat(barcode.format)) return@filter true
      val safe = isInsideSafe1DBounds(barcode, orientedWidth, orientedHeight)
      if (!safe) clipped1D = true
      safe
    }
    if (unclipped.isEmpty()) return BarcodeSelection(null, hadEdgeClipped1D = clipped1D)
    if (unclipped.size == 1) return BarcodeSelection(unclipped.first(), hadEdgeClipped1D = false)

    val best = unclipped.minByOrNull { barcode ->
      val box = barcode.boundingBox ?: return@minByOrNull Double.MAX_VALUE
      val dist = hypot(box.exactCenterX() - centerX, box.exactCenterY() - centerY)
      if (prefer1D && is1DRetailFormat(barcode.format)) dist * 0.28 else dist
    }
    return BarcodeSelection(best, hadEdgeClipped1D = false)
  }

  private fun isInsideSafe1DBounds(
    barcode: Barcode,
    orientedWidth: Int,
    orientedHeight: Int,
  ): Boolean {
    val box = barcode.boundingBox ?: return true
    if (box.width() < 20 && box.height() < 20) return false
    val marginX = maxOf(6, (orientedWidth * 0.025f).toInt())
    val marginY = maxOf(6, (orientedHeight * 0.025f).toInt())
    return if (box.width() >= box.height()) {
      box.left >= marginX && box.right <= orientedWidth - marginX
    } else {
      box.top >= marginY && box.bottom <= orientedHeight - marginY
    }
  }

  private fun is1DRetailFormat(mlKitFormat: Int): Boolean = when (mlKitFormat) {
    Barcode.FORMAT_EAN_13,
    Barcode.FORMAT_EAN_8,
    Barcode.FORMAT_UPC_A,
    Barcode.FORMAT_UPC_E,
    Barcode.FORMAT_CODE_128,
    Barcode.FORMAT_CODE_39,
    Barcode.FORMAT_CODE_93,
    Barcode.FORMAT_ITF,
    Barcode.FORMAT_CODABAR -> true
    else -> false
  }

  fun formatLabel(mlKitFormat: Int): String = when (mlKitFormat) {
    Barcode.FORMAT_EAN_13 -> "EAN-13"
    Barcode.FORMAT_EAN_8 -> "EAN-8"
    Barcode.FORMAT_UPC_A -> "UPC-A"
    Barcode.FORMAT_UPC_E -> "UPC-E"
    Barcode.FORMAT_CODE_128 -> "CODE-128"
    Barcode.FORMAT_CODE_39 -> "CODE-39"
    Barcode.FORMAT_CODE_93 -> "CODE-93"
    Barcode.FORMAT_ITF -> "ITF"
    Barcode.FORMAT_CODABAR -> "CODABAR"
    Barcode.FORMAT_QR_CODE -> "QR"
    Barcode.FORMAT_DATA_MATRIX -> "DATA MATRIX"
    Barcode.FORMAT_PDF417 -> "PDF417"
    Barcode.FORMAT_AZTEC -> "AZTEC"
    else -> "BARCODE"
  }
}
