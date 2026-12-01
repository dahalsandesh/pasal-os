package com.pasalos.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pasalos.app.model.BarcodeLookupDto
import com.pasalos.app.model.MobileCartItem
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.BrandTealSoft
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.MutedSurface
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary

/**
 * Mobile Checkout cart bottom panel supporting quantity adjustment and 1-tap Cash/QR checkout.
 */
@Composable
fun CheckoutBottomPanel(
  cart: List<MobileCartItem>,
  onChangeQty: (String, Int) -> Unit,
  onCheckout: (String) -> Unit,
) {
  val total = cart.sumOf { (it.product.sellingPrice.toDoubleOrNull() ?: 0.0) * it.quantity }
  Surface(
    modifier = Modifier.fillMaxWidth(),
    color = CardSurface,
    shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
    border = BorderStroke(1.dp, BorderSlate),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text("Mobile Cart (${cart.sumOf { it.quantity }})", color = TextPrimary, fontWeight = FontWeight.Bold)
        Text("NPR ${"%.2f".format(total)}", color = BrandTeal, fontWeight = FontWeight.Bold)
      }
      if (cart.isEmpty()) {
        Text("Scan product barcodes to add items to bill", color = TextSecondary, fontSize = 12.sp)
      } else {
        LazyColumn(modifier = Modifier.heightIn(max = 135.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          items(cart, key = { it.product.id }) { line ->
            Row(
              modifier = Modifier.fillMaxWidth(),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(line.product.name, color = TextPrimary, fontSize = 13.sp, maxLines = 1)
                Text("NPR ${line.product.sellingPrice}", color = TextSecondary, fontSize = 11.sp)
              }
              Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { onChangeQty(line.product.id, -1) }) {
                  Icon(Icons.Rounded.Remove, null, tint = TextSecondary)
                }
                Text("${line.quantity}", color = TextPrimary, fontWeight = FontWeight.Bold)
                IconButton(onClick = { onChangeQty(line.product.id, 1) }) {
                  Icon(Icons.Rounded.Add, null, tint = BrandTeal)
                }
              }
            }
          }
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Button(
            onClick = { onCheckout("CASH") },
            modifier = Modifier.weight(1f),
            colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
          ) { Text("Cash Checkout", fontWeight = FontWeight.SemiBold) }
          OutlinedButton(
            onClick = { onCheckout("QR_DIGITAL") },
            modifier = Modifier.weight(1f),
            border = BorderStroke(1.dp, BorderSlate),
          ) { Text("QR / Fonepay", color = TextPrimary) }
        }
      }
    }
  }
}

/**
 * Web POS bridge panel allowing cashiers to choose which browser counter receives live scans.
 */
@Composable
fun WebBridgeBottomPanel(
  sessions: List<ScanSessionDto>,
  selectedSessionId: String?,
  lastScanned: String?,
  onSelectSession: (String) -> Unit,
) {
  Surface(
    modifier = Modifier.fillMaxWidth(),
    color = CardSurface,
    shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
    border = BorderStroke(1.dp, BorderSlate),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text("Stream to Active Web POS", color = TextPrimary, fontWeight = FontWeight.Bold)
      if (sessions.isEmpty()) {
        Text("Open Web POS in desktop browser first to activate a counter session.", color = TextSecondary, fontSize = 12.sp)
      } else {
        sessions.take(3).forEach { session ->
          val active = session.id == selectedSessionId
          Surface(
            onClick = { onSelectSession(session.id) },
            color = if (active) BrandTealSoft else MutedSurface,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, if (active) BrandTeal else BorderSlate),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Text(session.label, color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
              Text(if (active) "CONNECTED" else "Select", color = if (active) BrandTeal else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
          }
        }
      }
      if (!lastScanned.isNullOrBlank()) {
        Text("Last Scan: $lastScanned", color = BrandTeal, fontSize = 12.sp, fontWeight = FontWeight.Medium)
      }
    }
  }
}

/**
 * Stock-In confirmation dialog triggered when scanning goods into warehouse/pharmacy inventory.
 */
@Composable
fun StockInModalDialog(
  lookup: BarcodeLookupDto,
  isPharmacy: Boolean,
  suppliers: List<SupplierDto>,
  onDismiss: () -> Unit,
  onSubmit: (
    name: String,
    sellingPrice: Double,
    qty: Double,
    cost: Double,
    supplierId: String?,
    batch: String?,
    expiry: String?,
  ) -> Unit,
) {
  var name by remember { mutableStateOf(lookup.product?.name ?: lookup.globalSuggestion?.name ?: "") }
  var selling by remember { mutableStateOf(lookup.product?.sellingPrice ?: "100") }
  var qty by remember { mutableStateOf("10") }
  var cost by remember { mutableStateOf(lookup.product?.costPrice ?: "50") }
  var batch by remember { mutableStateOf("") }
  var expiry by remember { mutableStateOf("") }
  val selectedSupplierId = suppliers.firstOrNull()?.id

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = { Text("Stock-In: ${lookup.barcode}", color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (lookup.product == null) {
          OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Product Name") })
          OutlinedTextField(value = selling, onValueChange = { selling = it }, label = { Text("Selling Price (NPR)") })
        } else {
          Text(lookup.product.name, color = BrandTeal, fontWeight = FontWeight.Bold)
        }
        OutlinedTextField(value = qty, onValueChange = { qty = it }, label = { Text("Quantity Received") })
        OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text("Unit Cost (NPR)") })
        if (isPharmacy) {
          OutlinedTextField(value = batch, onValueChange = { batch = it }, label = { Text("Batch Number") })
          OutlinedTextField(value = expiry, onValueChange = { expiry = it }, label = { Text("Expiry (YYYY-MM-DD)") })
        }
      }
    },
    confirmButton = {
      Button(
        onClick = {
          onSubmit(
            name,
            selling.toDoubleOrNull() ?: 100.0,
            qty.toDoubleOrNull() ?: 1.0,
            cost.toDoubleOrNull() ?: 0.0,
            selectedSupplierId,
            batch.ifBlank { null },
            expiry.ifBlank { null },
          )
        },
        colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
      ) { Text("Save Stock-In", fontWeight = FontWeight.SemiBold) }
    },
    dismissButton = {
      OutlinedButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
    },
  )
}
