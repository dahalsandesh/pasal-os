package com.pasalos.app.util

import android.graphics.Bitmap
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import java.util.Locale

/**
 * Pure EMVCo / NepalQR TLV parser + dynamic re-encoder (preserving scanned Fonepay/Bank
 * merchant tags 26-51 while injecting live amount tag 54, optional remarks tag 62,
 * and fresh CRC16-CCITT tag 63) plus offline ZXing ImageBitmap generator.
 */
object EmvQrBuilder {
  private fun tlv(tag: String, value: String): String {
    val len = value.length.toString().padStart(2, '0')
    return "$tag$len$value"
  }

  fun crc16Ccitt(input: String): String {
    var crc = 0xFFFF
    for (ch in input) {
      crc = crc xor ((ch.code and 0xFF) shl 8)
      repeat(8) {
        crc = if ((crc and 0x8000) != 0) ((crc shl 1) xor 0x1021) and 0xFFFF else (crc shl 1) and 0xFFFF
      }
    }
    return crc.toString(16).uppercase(Locale.US).padStart(4, '0')
  }

  private fun parseEmvTlvTags(raw: String): List<Pair<String, String>>? {
    val tags = mutableListOf<Pair<String, String>>()
    var cursor = 0
    while (cursor + 4 <= raw.length) {
      val tag = raw.substring(cursor, cursor + 2)
      val len = raw.substring(cursor + 2, cursor + 4).toIntOrNull() ?: return null
      if (len < 0 || cursor + 4 + len > raw.length) return null
      val value = raw.substring(cursor + 4, cursor + 4 + len)
      tags += tag to value
      cursor += 4 + len
    }
    return if (cursor == raw.length && tags.isNotEmpty()) tags else null
  }

  fun buildDynamicQrPayload(
    storeName: String,
    merchantCode: String? = null,
    providerLabel: String? = null,
    bankAccountNumber: String? = null,
    autoFillRemarks: Boolean = true,
    amountNpr: Double,
    reference: String,
  ): String {
    val rawTemplate = merchantCode.orEmpty().trim()
    val amount = String.format(Locale.US, "%.2f", amountNpr.coerceAtLeast(0.01))
    val ref = reference.replace(Regex("[^A-Za-z0-9\\-_ ]"), "").trim().take(24)
    val includeRemarks = autoFillRemarks && ref.isNotEmpty()

    if (rawTemplate.startsWith("000201")) {
      val parsed = parseEmvTlvTags(rawTemplate)
      if (parsed != null) {
        val filtered = parsed
          .filter { (tag, _) -> tag != "63" && tag != "54" && tag != "01" && tag != "00" && tag != "62" }
        val result = mutableListOf("00" to "01", "01" to "12")
        result.addAll(filtered)
        result += "54" to amount
        if (result.none { it.first == "53" }) result += "53" to "524"
        if (result.none { it.first == "58" }) result += "58" to "NP"
        if (includeRemarks) {
          val existing62 = parsed.firstOrNull { it.first == "62" }?.second
          val refSub = tlv("05", ref)
          result += if (existing62 != null && !existing62.contains(refSub)) {
            "62" to "$existing62$refSub"
          } else {
            "62" to refSub
          }
        }
        val body = result.joinToString("") { (tag, value) -> tlv(tag, value) } + "6304"
        return "$body${crc16Ccitt(body)}"
      }
    }

    val accountOrId = bankAccountNumber?.trim()?.takeIf { it.isNotEmpty() }
      ?: rawTemplate.ifEmpty { "PASALOS-DEMO" }
    val cleanName = storeName.trim().take(25).ifEmpty { "PasalOS Store" }
    val providerTag = tlv("00", (providerLabel ?: "NPQR").take(20)) + tlv("01", accountOrId.take(40))
    val body = buildString {
      append(tlv("00", "01"))
      append(tlv("01", "12"))
      append(tlv("26", providerTag))
      append(tlv("52", "5999"))
      append(tlv("53", "524"))
      append(tlv("54", amount))
      append(tlv("58", "NP"))
      append(tlv("59", cleanName))
      append(tlv("60", "KATHMANDU"))
      if (includeRemarks) append(tlv("62", tlv("05", ref)))
      append("6304")
    }
    return "$body${crc16Ccitt(body)}"
  }

  fun renderQrBitmap(payload: String, sizePx: Int = 520): ImageBitmap {
    val hints = mapOf(EncodeHintType.MARGIN to 1)
    val matrix = QRCodeWriter().encode(payload, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
    val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.RGB_565)
    for (x in 0 until sizePx) {
      for (y in 0 until sizePx) {
        bmp.setPixel(x, y, if (matrix.get(x, y)) android.graphics.Color.BLACK else android.graphics.Color.WHITE)
      }
    }
    return bmp.asImageBitmap()
  }
}
