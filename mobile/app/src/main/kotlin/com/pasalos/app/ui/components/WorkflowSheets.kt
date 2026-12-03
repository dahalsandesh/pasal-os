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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import com.pasalos.app.model.CustomerDto
import com.pasalos.app.model.LiveCartSnapshotDto
import com.pasalos.app.model.MobileCartItem
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.model.unitPriceFor
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.BrandTealSoft
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.CrimsonAlert
import com.pasalos.app.ui.theme.MutedSurface
import com.pasalos.app.ui.theme.ScanEmerald
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary

/**
 * Mobile Checkout panel supporting catalog lookup for unbarcoded items, optional customer
 * Udharo selection, quantity steppers, and 1-tap Cash / QR / Udharo checkout.
 */
@Composable
fun CheckoutBottomPanel(
  cart: List<MobileCartItem>,
  priceTier: String,
  showWholesaleToggle: Boolean,
  discountAmount: Double,
  autoShowReceipt: Boolean,
  hasLastReceipt: Boolean,
  customers: List<CustomerDto>,
  selectedCustomerId: String?,
  busy: Boolean,
  onSetPriceTier: (String) -> Unit,
  onSetDiscount: (Double) -> Unit,
  onToggleAutoShowReceipt: () -> Unit,
  onOpenLastReceipt: () -> Unit,
  onOpenQrSetup: () -> Unit,
  onSelectCustomer: (String?) -> Unit,
  onOpenCatalog: () -> Unit,
  onChangeQty: (String, Int) -> Unit,
  onCheckout: (String) -> Unit,
) {
  val subtotal = cart.sumOf { it.product.unitPriceFor(priceTier) * it.quantity }
  val netTotal = (subtotal - discountAmount).coerceAtLeast(0.0)
  var custMenuOpen by remember { mutableStateOf(false) }
  var discDialogOpen by remember { mutableStateOf(false) }
  var discInput by remember(discountAmount) { mutableStateOf(if (discountAmount > 0) discountAmount.toString() else "") }
  val selectedCust = customers.firstOrNull { it.id == selectedCustomerId }

  Surface(
    modifier = Modifier.fillMaxWidth(),
    color = CardSurface,
    shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
    border = BorderStroke(1.dp, BorderSlate),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Text("Bill (${cart.sumOf { it.quantity }} items)", color = TextPrimary, fontWeight = FontWeight.Bold)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedButton(
            onClick = onOpenCatalog,
            border = BorderStroke(1.dp, BorderSlate),
          ) {
            Icon(Icons.Rounded.Search, null, tint = BrandTeal)
            Text("Catalog", color = BrandTeal, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
          }
          Text("NPR ${"%.2f".format(netTotal)}", color = BrandTeal, fontWeight = FontWeight.Bold)
        }
      }

      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        if (showWholesaleToggle) {
          val nextTier = if (priceTier == "WHOLESALE") "RETAIL" else "WHOLESALE"
          Surface(
            onClick = { onSetPriceTier(nextTier) },
            color = if (priceTier == "WHOLESALE") BrandTealSoft else MutedSurface,
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, if (priceTier == "WHOLESALE") BrandTeal else BorderSlate),
          ) {
            Text(
              if (priceTier == "WHOLESALE") "Wholesale" else "Retail",
              color = if (priceTier == "WHOLESALE") BrandTeal else TextPrimary,
              fontSize = 10.sp,
              fontWeight = FontWeight.SemiBold,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
            )
          }
        }
        if (cart.isNotEmpty()) {
          Surface(
            onClick = { discDialogOpen = true },
            color = if (discountAmount > 0) BrandTealSoft else MutedSurface,
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, if (discountAmount > 0) BrandTeal else BorderSlate),
          ) {
            Text(
              if (discountAmount > 0) "Disc: -${"%.0f".format(discountAmount)}" else "Discount",
              color = if (discountAmount > 0) BrandTeal else TextPrimary,
              fontSize = 10.sp,
              fontWeight = FontWeight.SemiBold,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
            )
          }
        }
        Surface(
          onClick = onToggleAutoShowReceipt,
          color = if (autoShowReceipt) BrandTealSoft else MutedSurface,
          shape = RoundedCornerShape(8.dp),
          border = BorderStroke(1.dp, if (autoShowReceipt) BrandTeal else BorderSlate),
        ) {
          Text(
            if (autoShowReceipt) "Auto Bill: ON" else "Auto Bill: OFF",
            color = if (autoShowReceipt) BrandTeal else TextSecondary,
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
          )
        }
        Surface(
          onClick = onOpenQrSetup,
          color = MutedSurface,
          shape = RoundedCornerShape(8.dp),
          border = BorderStroke(1.dp, BorderSlate),
        ) {
          Text("QR Setup", color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
        }
        if (hasLastReceipt) {
          Surface(
            onClick = onOpenLastReceipt,
            color = BrandTealSoft,
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, BrandTeal),
          ) {
            Text("Last Bill", color = BrandTeal, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
          }
        }
      }

      if (cart.isEmpty()) {
        Text("Scan barcode or tap Catalog to add unbarcoded goods", color = TextSecondary, fontSize = 12.sp)
      } else {
        LazyColumn(modifier = Modifier.heightIn(max = 125.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          items(cart, key = { it.product.id }) { line ->
            val unitPrice = line.product.unitPriceFor(priceTier)
            Row(
              modifier = Modifier.fillMaxWidth(),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  buildString {
                    append(line.product.name)
                    if (line.product.variant.isNotBlank()) append(" (${line.product.variant})")
                  },
                  color = TextPrimary,
                  fontSize = 13.sp,
                  maxLines = 1,
                )
                Text("NPR ${"%.2f".format(unitPrice)} • ${line.product.baseUnit}", color = TextSecondary, fontSize = 11.sp)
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

        if (customers.isNotEmpty()) {
          Surface(
            onClick = { custMenuOpen = true },
            color = MutedSurface,
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, BorderSlate),
          ) {
            Text(
              text = "Customer: ${selectedCust?.name ?: "Walk-in Customer"}",
              color = TextPrimary,
              fontSize = 11.sp,
              modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 7.dp),
            )
            DropdownMenu(expanded = custMenuOpen, onDismissRequest = { custMenuOpen = false }) {
              DropdownMenuItem(text = { Text("Walk-in Customer") }, onClick = { onSelectCustomer(null); custMenuOpen = false })
              customers.forEach { c ->
                DropdownMenuItem(text = { Text("${c.name} (${c.phone})") }, onClick = { onSelectCustomer(c.id); custMenuOpen = false })
              }
            }
          }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          Button(
            onClick = { onCheckout("CASH") },
            enabled = !busy,
            modifier = Modifier.weight(1f),
            colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
          ) { Text("Cash", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
          OutlinedButton(
            onClick = { onCheckout("QR_DIGITAL") },
            enabled = !busy,
            modifier = Modifier.weight(1f),
            border = BorderStroke(1.dp, BorderSlate),
          ) { Text("QR", color = TextPrimary, fontSize = 12.sp) }
          if (selectedCustomerId != null) {
            OutlinedButton(
              onClick = { onCheckout("CREDIT_UDHARO") },
              enabled = !busy,
              modifier = Modifier.weight(1f),
              border = BorderStroke(1.dp, BrandTeal),
            ) { Text("Credit", color = BrandTeal, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
          }
        }
      }
    }
  }

  if (discDialogOpen) {
    AlertDialog(
      onDismissRequest = { discDialogOpen = false },
      containerColor = CardSurface,
      title = { Text("Bill Discount / Round-Off", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) },
      text = {
        OutlinedTextField(
          value = discInput,
          onValueChange = { discInput = it },
          label = { Text("Discount Amount (NPR)") },
          singleLine = true,
        )
      },
      confirmButton = {
        Button(
          onClick = {
            onSetDiscount(discInput.toDoubleOrNull()?.coerceAtMost(subtotal) ?: 0.0)
            discDialogOpen = false
          },
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) { Text("Apply") }
      },
      dismissButton = { OutlinedButton(onClick = { discDialogOpen = false }) { Text("Cancel") } },
    )
  }
}

/**
 * WebSocket counter bridge displaying live synced Web Cart state + remote 1-tap PC billing controls.
 */
@Composable
fun WebBridgeBottomPanel(
  sessions: List<ScanSessionDto>,
  selectedSessionId: String?,
  wsConnected: Boolean,
  webCartSnapshot: LiveCartSnapshotDto?,
  lastScanned: String?,
  onSelectSession: (String) -> Unit,
  onReconnect: () -> Unit,
  onRemoteAction: (action: String, productId: String?, paymentMethod: String?) -> Unit,
) {
  Surface(
    modifier = Modifier.fillMaxWidth(),
    color = CardSurface,
    shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
    border = BorderStroke(1.dp, BorderSlate),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Web POS Sync", color = TextPrimary, fontWeight = FontWeight.Bold)
          Surface(
            color = if (wsConnected) BrandTealSoft else MutedSurface,
            shape = RoundedCornerShape(20.dp),
            border = BorderStroke(1.dp, if (wsConnected) ScanEmerald else BorderSlate),
          ) {
            Text(
              if (wsConnected) "WS LIVE" else "Offline",
              color = if (wsConnected) BrandTeal else TextSecondary,
              fontSize = 10.sp,
              fontWeight = FontWeight.Bold,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
            )
          }
        }
        IconButton(onClick = onReconnect) {
          Icon(Icons.Rounded.Refresh, contentDescription = "Sync Counter", tint = BrandTeal)
        }
      }

      if (sessions.isNotEmpty()) {
        val active = sessions.firstOrNull { it.id == selectedSessionId } ?: sessions.first()
        Surface(
          onClick = { onSelectSession(active.id) },
          color = BrandTealSoft,
          shape = RoundedCornerShape(10.dp),
          border = BorderStroke(1.dp, BrandTeal),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Text(active.label, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Text("NPR ${"%.2f".format(webCartSnapshot?.total ?: 0.0)}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 12.sp)
          }
        }
      }

      val webItems = webCartSnapshot?.items.orEmpty()
      if (webItems.isNotEmpty()) {
        LazyColumn(modifier = Modifier.heightIn(max = 90.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
          items(webItems, key = { it.productId }) { item ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("${item.name} x${item.quantity.toInt()}", color = TextPrimary, fontSize = 11.sp, modifier = Modifier.weight(1f), maxLines = 1)
              Text("NPR ${"%.0f".format(item.quantity * item.sellingPrice)}", color = TextSecondary, fontSize = 11.sp)
            }
          }
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          Button(
            onClick = { onRemoteAction("CHECKOUT", null, "CASH") },
            modifier = Modifier.weight(1f),
            colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
          ) { Text("Cash Bill", fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
          OutlinedButton(
            onClick = { onRemoteAction("SHOW_QR", null, "QR_DIGITAL") },
            modifier = Modifier.weight(1f),
            border = BorderStroke(1.dp, BrandTeal),
          ) { Text("QR on Web", color = BrandTeal, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
          OutlinedButton(
            onClick = { onRemoteAction("CLEAR_CART", null, null) },
            border = BorderStroke(1.dp, BorderSlate),
          ) { Text("Clear", color = CrimsonAlert, fontSize = 11.sp) }
        }
      } else if (!lastScanned.isNullOrBlank()) {
        Text("Last Scan: $lastScanned", color = BrandTeal, fontSize = 12.sp, fontWeight = FontWeight.Medium)
      } else {
        Text("Aim camera to stream scans onto desktop Web POS live.", color = TextSecondary, fontSize = 12.sp)
      }
    }
  }
}

/**
 * Dual-tab Stock-In & Barcode Link dialog fixing stale barcode state, supporting adding stock
 * to new/zero-stock items OR linking scanned barcodes to existing unbarcoded store goods.
 */
@Composable
fun StockInModalDialog(
  lookup: BarcodeLookupDto,
  isPharmacy: Boolean,
  showWholesaleFields: Boolean = false,
  suppliers: List<SupplierDto>,
  existingProducts: List<ProductDto>,
  busy: Boolean,
  onDismiss: () -> Unit,
  onSubmitNewOrRestock: (
    name: String,
    sellingPrice: Double,
    qty: Double,
    cost: Double,
    supplierId: String?,
    batch: String?,
    expiry: String?,
    wholesalePrice: Double?,
    variant: String,
  ) -> Unit,
  onLinkExisting: (product: ProductDto, addStockQty: Double) -> Unit,
) {
  var activeTab by remember(lookup.barcode) { mutableIntStateOf(0) }
  var name by remember(lookup.barcode) { mutableStateOf(lookup.product?.name ?: lookup.globalSuggestion?.name ?: "") }
  var selling by remember(lookup.barcode) { mutableStateOf(lookup.product?.sellingPrice ?: "100") }
  var wholesale by remember(lookup.barcode) { mutableStateOf(lookup.product?.wholesalePrice ?: "") }
  var variant by remember(lookup.barcode) { mutableStateOf(lookup.product?.variant ?: "") }
  var qty by remember(lookup.barcode) { mutableStateOf("10") }
  var cost by remember(lookup.barcode) { mutableStateOf(lookup.product?.costPrice ?: "0") }
  var batch by remember(lookup.barcode) { mutableStateOf("") }
  var expiry by remember(lookup.barcode) { mutableStateOf("") }
  var linkSearch by remember(lookup.barcode) { mutableStateOf("") }
  var linkQty by remember(lookup.barcode) { mutableStateOf("10") }
  val selectedSupplierId = suppliers.firstOrNull()?.id

  val sortedCandidates = remember(existingProducts, linkSearch) {
    existingProducts
      .sortedBy { if (it.barcode.isNullOrBlank()) 0 else 1 }
      .filter { p ->
        linkSearch.isBlank() ||
          p.name.contains(linkSearch, ignoreCase = true) ||
          p.sku.contains(linkSearch, ignoreCase = true)
      }
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = {
      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
          if (lookup.product == null) "Barcode: ${lookup.barcode}" else "Restock: ${lookup.product.name}",
          color = TextPrimary,
          fontSize = 15.sp,
          fontWeight = FontWeight.Bold,
        )
        if (lookup.product == null && existingProducts.isNotEmpty()) {
          Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Surface(
              onClick = { activeTab = 0 },
              color = if (activeTab == 0) BrandTealSoft else MutedSurface,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, if (activeTab == 0) BrandTeal else BorderSlate),
            ) {
              Text("New Item", color = if (activeTab == 0) BrandTeal else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
            }
            Surface(
              onClick = { activeTab = 1 },
              color = if (activeTab == 1) BrandTealSoft else MutedSurface,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, if (activeTab == 1) BrandTeal else BorderSlate),
            ) {
              Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Link, null, tint = if (activeTab == 1) BrandTeal else TextSecondary)
                Text("Link Existing", color = if (activeTab == 1) BrandTeal else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
              }
            }
          }
        }
      }
    },
    text = {
      if (activeTab == 0 || lookup.product != null) {
        Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          if (lookup.product == null) {
            OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Product Name") })
            OutlinedTextField(value = selling, onValueChange = { selling = it }, label = { Text(if (showWholesaleFields) "Retail Price (NPR)" else "Selling Price (NPR)") })
            if (showWholesaleFields) {
              OutlinedTextField(value = wholesale, onValueChange = { wholesale = it }, label = { Text("Wholesale Price (NPR Optional)") })
              OutlinedTextField(value = variant, onValueChange = { variant = it }, label = { Text("Size / Color / Pack (Optional)") })
            }
          } else {
            Text("In Stock: ${lookup.product.totalStock} ${lookup.product.baseUnit}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 12.sp)
          }
          OutlinedTextField(value = qty, onValueChange = { qty = it }, label = { Text("Quantity Received") })
          OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text("Unit Cost (NPR Optional)") })
          if (isPharmacy) {
            OutlinedTextField(value = batch, onValueChange = { batch = it }, label = { Text("Batch # (Optional)") })
            OutlinedTextField(value = expiry, onValueChange = { expiry = it }, label = { Text("Expiry YYYY-MM-DD (Optional)") })
          }
        }
      } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = linkSearch, onValueChange = { linkSearch = it }, label = { Text("Search Existing Product") })
          OutlinedTextField(value = linkQty, onValueChange = { linkQty = it }, label = { Text("Add Stock Qty (0 to keep existing)") })
          LazyColumn(modifier = Modifier.heightIn(max = 180.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(sortedCandidates.take(20), key = { it.id }) { prod ->
              Surface(
                onClick = { if (!busy) onLinkExisting(prod, linkQty.toDoubleOrNull() ?: 0.0) },
                color = MutedSurface,
                shape = RoundedCornerShape(8.dp),
                border = BorderStroke(1.dp, BorderSlate),
              ) {
                Row(
                  modifier = Modifier.fillMaxWidth().padding(10.dp),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column(modifier = Modifier.weight(1f)) {
                    Text(prod.name, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Text("Stock: ${prod.totalStock} ${prod.baseUnit} • NPR ${prod.sellingPrice}", color = TextSecondary, fontSize = 10.sp)
                  }
                  Text(if (prod.barcode.isNullOrBlank()) "LINK" else "REPLACE", color = BrandTeal, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                }
              }
            }
          }
        }
      }
    },
    confirmButton = {
      if (activeTab == 0 || lookup.product != null) {
        Button(
          enabled = !busy,
          onClick = {
            onSubmitNewOrRestock(
              name,
              selling.toDoubleOrNull() ?: 100.0,
              qty.toDoubleOrNull() ?: 1.0,
              cost.toDoubleOrNull() ?: 0.0,
              selectedSupplierId,
              batch.ifBlank { null },
              expiry.ifBlank { null },
              wholesale.toDoubleOrNull(),
              variant,
            )
          },
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) { Text(if (busy) "Saving..." else "Save & Add Stock", fontWeight = FontWeight.SemiBold) }
      }
    },
    dismissButton = {
      OutlinedButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
    },
  )
}
