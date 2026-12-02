package com.pasalos.app.util

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.text.Html
import android.webkit.WebView
import android.webkit.WebViewClient
import com.pasalos.app.model.MobileCompletedReceipt
import com.pasalos.app.model.unitPriceFor

/**
 * Generates an 80mm-ready HTML thermal receipt and dispatches it to Android's native
 * PrintManager (compatible with RawBT / ESC-POS Bluetooth services, USB OTG, and PDF export).
 */
object MobilePrintHelper {
  fun printReceipt(context: Context, receipt: MobileCompletedReceipt) {
    val html = buildThermalHtml(receipt)
    val webView = WebView(context).apply {
      settings.javaScriptEnabled = false
    }
    webView.webViewClient = object : WebViewClient() {
      override fun onPageFinished(view: WebView?, url: String?) {
        val manager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
        val jobName = "PasalOS-Est-${receipt.invoiceNumber}"
        val adapter = webView.createPrintDocumentAdapter(jobName)
        manager.print(jobName, adapter, PrintAttributes.Builder().build())
      }
    }
    webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
  }

  private fun esc(text: String): String = Html.escapeHtml(text)

  fun buildThermalHtml(receipt: MobileCompletedReceipt): String {
    val rows = receipt.lines.joinToString("") { line ->
      val unit = line.product.unitPriceFor(receipt.priceTier)
      val amt = unit * line.quantity
      val label = buildString {
        append(esc(line.product.name))
        if (line.product.variant.isNotBlank()) append(" (${esc(line.product.variant)})")
      }
      "<tr><td>$label<br/><small>${line.quantity} x ${"%.2f".format(unit)}</small></td>" +
        "<td style='text-align:right'>${"%.2f".format(amt)}</td></tr>"
    }
    val panLine = receipt.store.panNumber.takeIf { it.isNotBlank() }?.let { "<div>PAN: ${esc(it)}</div>" } ?: ""
    val tierBadge = if (receipt.priceTier == "WHOLESALE") " • WHOLESALE" else ""
    val disclaimer = receipt.store.taxDisclaimer.ifBlank {
      if (receipt.store.vatEnabled) "Tax Invoice" else "Estimate / Internal Memo — Not a VAT Tax Invoice"
    }

    return """
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8"/>
          <style>
            @page { margin: 4mm; }
            body { font-family: monospace; width: 72mm; margin: 0 auto; color: #111; font-size: 11px; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .line { border-top: 1px dashed #333; margin: 6px 0; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 3px 0; vertical-align: top; }
          </style>
        </head>
        <body>
          <div class="center bold" style="font-size:14px">${esc(receipt.store.storeName)}</div>
          $panLine
          <div class="center">Estimate #${receipt.invoiceNumber} • ${esc(receipt.paymentMethod)}$tierBadge</div>
          <div class="line"></div>
          <table>$rows</table>
          <div class="line"></div>
          <table>
            <tr><td class="bold" style="font-size:13px">TOTAL (${esc(receipt.store.currency)})</td>
            <td class="bold" style="text-align:right;font-size:13px">${esc(receipt.totalAmount)}</td></tr>
          </table>
          <div class="line"></div>
          <div class="center">${esc(receipt.store.receiptFooter)}</div>
          <div class="center" style="margin-top:4px;font-size:9px">${esc(disclaimer)}</div>
        </body>
      </html>
    """.trimIndent()
  }
}
