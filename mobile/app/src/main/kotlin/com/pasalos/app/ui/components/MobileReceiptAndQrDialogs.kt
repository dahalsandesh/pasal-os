package com.pasalos.app.ui.components

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pasalos.app.model.MobileCartItem
import com.pasalos.app.model.MobileCompletedReceipt
import com.pasalos.app.model.StoreSummaryDto
import com.pasalos.app.model.formatShareText
import com.pasalos.app.model.unitPriceFor
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.BrandTealSoft
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.MutedSurface
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary
import com.pasalos.app.util.EmvQrBuilder
import com.pasalos.app.util.MobilePrintHelper

/**
 * Interactive Mobile QR collection modal showing a live ZXing-encoded dynamic EMVCo
 * NepalQR bitmap, structured bank details with copy-A/C, and one-tap confirmation.
 */
@Composable
fun MobilePaymentQrDialog(
  store: StoreSummaryDto,
  cart: List<MobileCartItem>,
  priceTier: String,
  discountAmount: Double = 0.0,
  busy: Boolean,
  onConfirmPaid: () -> Unit,
  onOpenQrSetup: () -> Unit,
  onDismiss: () -> Unit,
) {
  val clipboard = LocalClipboardManager.current
  var copiedNotice by remember { mutableStateOf(false) }
  val total = remember(cart, priceTier, discountAmount) {
    (cart.sumOf { it.product.unitPriceFor(priceTier) * it.quantity } - discountAmount).coerceAtLeast(0.01)
  }
  val reference = remember(total) { "POS-${System.currentTimeMillis() % 10000}" }
  val payload = remember(store, total, reference) {
    EmvQrBuilder.buildDynamicQrPayload(
      storeName = store.storeName,
      merchantCode = store.qrMerchantCode,
      providerLabel = store.qrProviderLabel,
      bankAccountNumber = store.bankAccountNumber,
      autoFillRemarks = store.qrAutoFillRemarks,
      amountNpr = total,
      reference = reference,
    )
  }
  val qrBitmap = remember(payload) { EmvQrBuilder.renderQrBitmap(payload, 520) }
  val isOfficialStandee = store.qrMerchantCode.trim().startsWith("000201")

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = {
      Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(store.qrProviderLabel.ifBlank { "Fonepay / NepalQR" }, color = BrandTeal, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Text("Collect NPR ${"%.2f".format(total)}", color = TextPrimary, fontSize = 19.sp, fontWeight = FontWeight.Bold)
      }
    },
    text = {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Surface(
          color = Color.White,
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.dp, BorderSlate),
        ) {
          Image(
            bitmap = qrBitmap,
            contentDescription = "Dynamic Payment QR",
            modifier = Modifier.size(210.dp).padding(10.dp),
          )
        }
        Text(store.storeName, color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        Text(
          if (store.qrAutoFillRemarks) "Remarks auto-filled ($reference)" else "Customer enters remarks manually",
          color = TextSecondary,
          fontSize = 11.sp,
        )
        if (store.bankAccountNumber.isNotBlank() || store.bankName.isNotBlank()) {
          Surface(
            color = MutedSurface,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, BorderSlate),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                if (store.bankName.isNotBlank()) Text(store.bankName, color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 11.sp)
                if (store.bankAccountName.isNotBlank()) Text(store.bankAccountName, color = TextSecondary, fontSize = 11.sp)
                if (store.bankAccountNumber.isNotBlank()) Text("A/C: ${store.bankAccountNumber}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 12.sp)
              }
              if (store.bankAccountNumber.isNotBlank()) {
                IconButton(onClick = {
                  clipboard.setText(AnnotatedString(store.bankAccountNumber))
                  copiedNotice = true
                }) {
                  Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy A/C", tint = BrandTeal)
                }
              }
            }
          }
          if (copiedNotice) Text("Bank account number copied", color = BrandTeal, fontSize = 10.sp)
        }
        if (!isOfficialStandee) {
          Surface(
            onClick = onOpenQrSetup,
            color = Color(0xFFFEF3C7),
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, Color(0xFFF59E0B)),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Text(
              "Standee QR not linked yet — tap to scan shop Fonepay/NepalPay QR for bank-app auto-fill.",
              color = Color(0xFF92400E),
              fontSize = 11.sp,
              modifier = Modifier.padding(8.dp),
            )
          }
        }
      }
    },
    confirmButton = {
      Button(
        onClick = onConfirmPaid,
        enabled = !busy,
        colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
      ) { Text(if (busy) "Saving..." else "Confirm QR Paid", fontWeight = FontWeight.SemiBold) }
    },
    dismissButton = { OutlinedButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) } },
  )
}

/**
 * Styled 80mm receipt dialog on Mobile supporting Android thermal/PDF printing and WhatsApp/SMS share.
 */
@Composable
fun MobileReceiptDialog(
  receipt: MobileCompletedReceipt,
  onDismiss: () -> Unit,
) {
  val context = LocalContext.current
  val shareText = remember(receipt) { receipt.formatShareText() }

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = {
      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text("Estimate #${receipt.invoiceNumber}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        Text(receipt.paymentMethod, color = TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
      }
    },
    text = {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .background(Color(0xFFF8FAFC), RoundedCornerShape(10.dp))
          .padding(12.dp)
          .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(5.dp),
      ) {
        Text(receipt.store.storeName, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
        if (receipt.priceTier == "WHOLESALE") {
          Text("WHOLESALE RATE", color = BrandTeal, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
        }
        HorizontalDivider(color = BorderSlate)
        receipt.lines.forEach { l ->
          val unit = l.product.unitPriceFor(receipt.priceTier)
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("${l.product.name} x${l.quantity}", color = TextPrimary, fontSize = 11.sp, fontFamily = FontFamily.Monospace, modifier = Modifier.weight(1f))
            Text("NPR ${"%.2f".format(unit * l.quantity)}", color = TextPrimary, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
          }
        }
        HorizontalDivider(color = BorderSlate)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          Text("TOTAL", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp, fontFamily = FontFamily.Monospace)
          Text("NPR ${receipt.totalAmount}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 13.sp, fontFamily = FontFamily.Monospace)
        }
        if (receipt.store.receiptFooter.isNotBlank()) {
          Text(receipt.store.receiptFooter, color = TextSecondary, fontSize = 10.sp, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
        }
      }
    },
    confirmButton = {
      Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        OutlinedButton(onClick = { MobilePrintHelper.printReceipt(context, receipt) }) {
          Icon(Icons.Rounded.Print, null, tint = BrandTeal)
          Text("Print", color = BrandTeal, fontSize = 12.sp)
        }
        Button(
          onClick = {
            val intent = Intent(Intent.ACTION_SEND).apply {
              type = "text/plain"
              putExtra(Intent.EXTRA_TEXT, shareText)
            }
            context.startActivity(Intent.createChooser(intent, "Share PasalOS Bill"))
          },
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) {
          Icon(Icons.Rounded.Share, null)
          Text("Share", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
      }
    },
    dismissButton = { OutlinedButton(onClick = onDismiss) { Text("Done", color = TextSecondary) } },
  )
}

/**
 * Lets owners configure real bank details or scan their shop Fonepay/NepalPay standee QR
 * directly with the phone camera so dynamic payment QR works accurately.
 */
@Composable
fun StoreQrSetupDialog(
  store: StoreSummaryDto,
  scannedPayload: String?,
  busy: Boolean,
  onScanStandeeQr: () -> Unit,
  onSave: (provider: String, bankName: String, acctName: String, acctNo: String, qrCode: String, autoRemarks: Boolean) -> Unit,
  onDismiss: () -> Unit,
) {
  var provider by remember(store.storeId) { mutableStateOf(store.qrProviderLabel) }
  var bankName by remember(store.storeId) { mutableStateOf(store.bankName) }
  var acctName by remember(store.storeId) { mutableStateOf(store.bankAccountName) }
  var acctNo by remember(store.storeId) { mutableStateOf(store.bankAccountNumber) }
  var qrCode by remember(store.storeId, scannedPayload) { mutableStateOf(scannedPayload ?: store.qrMerchantCode) }
  var autoRemarks by remember(store.storeId) { mutableStateOf(store.qrAutoFillRemarks) }

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = { Text("Payment QR & Bank Setup", color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold) },
    text = {
      Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Surface(
          onClick = onScanStandeeQr,
          color = BrandTealSoft,
          shape = RoundedCornerShape(10.dp),
          border = BorderStroke(1.dp, BrandTeal),
          modifier = Modifier.fillMaxWidth(),
        ) {
          Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Rounded.QrCodeScanner, null, tint = BrandTeal)
            Text("Scan Shop Fonepay / Bank Standee QR", color = BrandTeal, fontSize = 12.sp, fontWeight = FontWeight.Bold)
          }
        }
        OutlinedTextField(value = provider, onValueChange = { provider = it }, label = { Text("QR Network Label") }, singleLine = true)
        OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name (e.g. NIC Asia)") }, singleLine = true)
        OutlinedTextField(value = acctName, onValueChange = { acctName = it }, label = { Text("Account Holder Name") }, singleLine = true)
        OutlinedTextField(value = acctNo, onValueChange = { acctNo = it }, label = { Text("Account Number") }, singleLine = true)
        OutlinedTextField(value = qrCode, onValueChange = { qrCode = it }, label = { Text("EMVCo Payload (000201...) or Merchant ID") }, maxLines = 3)
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
          Text("Auto-fill remarks in QR", color = TextPrimary, fontSize = 12.sp)
          Switch(checked = autoRemarks, onCheckedChange = { autoRemarks = it })
        }
      }
    },
    confirmButton = {
      Button(
        onClick = { onSave(provider, bankName, acctName, acctNo, qrCode, autoRemarks) },
        enabled = !busy,
        colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
      ) { Text(if (busy) "Saving..." else "Save QR Settings", fontWeight = FontWeight.SemiBold) }
    },
    dismissButton = { OutlinedButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) } },
  )
}
