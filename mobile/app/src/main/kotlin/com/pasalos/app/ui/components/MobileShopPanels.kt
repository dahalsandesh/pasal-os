package com.pasalos.app.ui.components

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.net.toUri
import com.pasalos.app.model.CustomerDto
import com.pasalos.app.model.DashboardMetricsDto
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.unitPriceFor
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.BrandTealSoft
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.MutedSurface
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary

/**
 * Searchable catalog dialog for phone-only shopkeepers to bill or restock unbarcoded
 * products (rice, lentils, loose goods) and load Nepal starter items in one tap.
 */
@Composable
fun CatalogPickerDialog(
  products: List<ProductDto>,
  priceTier: String = "RETAIL",
  isStockMode: Boolean,
  busy: Boolean,
  onSelectForCart: (ProductDto) -> Unit,
  onSelectForStock: (ProductDto) -> Unit,
  onSeedStarter: () -> Unit,
  onDismiss: () -> Unit,
) {
  var query by remember { mutableStateOf("") }
  val filtered = remember(products, query) {
    products.filter {
      query.isBlank() ||
        it.name.contains(query, ignoreCase = true) ||
        it.variant.contains(query, ignoreCase = true) ||
        it.sku.contains(query, ignoreCase = true) ||
        (it.barcode?.contains(query, ignoreCase = true) ?: false)
    }
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = {
      Text(
        if (isStockMode) "Pick Product to Restock" else "Catalog (${products.size} items)",
        color = TextPrimary,
        fontWeight = FontWeight.Bold,
        fontSize = 16.sp,
      )
    },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (products.isEmpty()) {
          Text(
            "Store inventory is empty. Load Nepal starter items or scan a barcode with the camera.",
            color = TextSecondary,
            fontSize = 12.sp,
          )
          Button(
            onClick = onSeedStarter,
            enabled = !busy,
            colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Icon(Icons.Rounded.AutoAwesome, null)
            Text(if (busy) "Loading..." else "Load Sample Starter Items", fontWeight = FontWeight.SemiBold)
          }
        } else {
          OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Search name, SKU, or barcode...") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )
          LazyColumn(modifier = Modifier.heightIn(max = 280.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(filtered, key = { it.id }) { p ->
              val stockNum = p.totalStock.toDoubleOrNull() ?: 0.0
              Surface(
                onClick = { if (isStockMode) onSelectForStock(p) else onSelectForCart(p) },
                color = MutedSurface,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, BorderSlate),
              ) {
                Row(
                  modifier = Modifier.fillMaxWidth().padding(10.dp),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column(modifier = Modifier.weight(1f)) {
                    Text(
                      buildString {
                        append(p.name)
                        if (p.variant.isNotBlank()) append(" (${p.variant})")
                      },
                      color = TextPrimary,
                      fontSize = 13.sp,
                      fontWeight = FontWeight.SemiBold,
                    )
                    val activePrice = p.unitPriceFor(priceTier)
                    Text(
                      "NPR ${"%.2f".format(activePrice)}" +
                        (if (priceTier == "WHOLESALE" && !p.wholesalePrice.isNullOrBlank()) " [WS]" else "") +
                        " • Stock: $stockNum ${p.baseUnit}" +
                        if (p.barcode.isNullOrBlank()) " • No barcode" else "",
                      color = TextSecondary,
                      fontSize = 11.sp,
                    )
                  }
                  Icon(Icons.Rounded.Add, null, tint = BrandTeal)
                }
              }
            }
          }
        }
      }
    },
    confirmButton = { OutlinedButton(onClick = onDismiss) { Text("Close", color = TextSecondary) } },
  )
}

/**
 * Full-screen mobile Khata & Today Ledger view letting solo shopkeepers check daily Cash/QR
 * revenue and collect Udharo or send WhatsApp reminders without desktop access.
 */
@Composable
fun KhataAndTodayPanel(
  metrics: DashboardMetricsDto?,
  customers: List<CustomerDto>,
  busy: Boolean,
  onCollectUdharo: (customerId: String, amount: Double) -> Unit,
  onCreateCustomer: (name: String, phone: String) -> Unit,
) {
  val context = LocalContext.current
  var settlingCust by remember { mutableStateOf<CustomerDto?>(null) }
  var settleAmount by remember { mutableStateOf("") }
  var addCustOpen by remember { mutableStateOf(false) }
  var newCustName by remember { mutableStateOf("") }
  var newCustPhone by remember { mutableStateOf("") }

  Column(
    modifier = Modifier.fillMaxSize().padding(14.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      Surface(
        modifier = Modifier.weight(1f),
        color = CardSurface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BorderSlate),
      ) {
        Column(modifier = Modifier.padding(12.dp)) {
          Text("Today Sales", color = TextSecondary, fontSize = 11.sp)
          Text("NPR ${metrics?.todayRevenue ?: "0.00"}", color = BrandTeal, fontWeight = FontWeight.Bold, fontSize = 16.sp)
          Text("${metrics?.todaySalesCount ?: 0} bills", color = TextSecondary, fontSize = 10.sp)
        }
      }
      Surface(
        modifier = Modifier.weight(1f),
        color = CardSurface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BorderSlate),
      ) {
        Column(modifier = Modifier.padding(12.dp)) {
          Text("Total Receivable", color = TextSecondary, fontSize = 11.sp)
          Text("NPR ${metrics?.totalCustomerUdharo ?: "0.00"}", color = Color(0xFFB45309), fontWeight = FontWeight.Bold, fontSize = 16.sp)
          Text("Low stock: ${metrics?.lowStockCount ?: 0}", color = TextSecondary, fontSize = 10.sp)
        }
      }
    }

    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Text("Accounts Receivable (${customers.size})", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
      OutlinedButton(
        onClick = { addCustOpen = true },
        border = BorderStroke(1.dp, BrandTeal),
      ) { Text("+ Customer", color = BrandTeal, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
    }
    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
      items(customers, key = { it.id }) { cust ->
        val due = cust.creditBalance.toDoubleOrNull() ?: 0.0
        Surface(
          color = CardSurface,
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.dp, BorderSlate),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(cust.name, color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
              Text("Receivable: NPR ${cust.creditBalance}", color = if (due > 0) Color(0xFFB45309) else TextSecondary, fontSize = 12.sp)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
              if (due > 0 && cust.whatsappReminderUrl.isNotBlank()) {
                OutlinedButton(
                  onClick = {
                    context.startActivity(Intent(Intent.ACTION_VIEW, cust.whatsappReminderUrl.toUri()))
                  },
                  border = BorderStroke(1.dp, BorderSlate),
                ) { Text("WhatsApp", fontSize = 11.sp, color = BrandTeal) }
              }
              if (due > 0) {
                Button(
                  onClick = { settlingCust = cust; settleAmount = cust.creditBalance },
                  enabled = !busy,
                  colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
                ) { Text("Receive", fontSize = 11.sp) }
              }
            }
          }
        }
      }
    }
  }

  settlingCust?.let { target ->
    AlertDialog(
      onDismissRequest = { settlingCust = null },
      containerColor = CardSurface,
      title = { Text("Receive Payment: ${target.name}", color = TextPrimary, fontWeight = FontWeight.Bold) },
      text = {
        OutlinedTextField(
          value = settleAmount,
          onValueChange = { settleAmount = it },
          label = { Text("Cash Received (NPR)") },
        )
      },
      confirmButton = {
        Button(
          onClick = {
            settleAmount.toDoubleOrNull()?.takeIf { it > 0 }?.let { onCollectUdharo(target.id, it) }
            settlingCust = null
          },
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) { Text("Save Payment") }
      },
      dismissButton = { OutlinedButton(onClick = { settlingCust = null }) { Text("Cancel") } },
    )
  }

  if (addCustOpen) {
    AlertDialog(
      onDismissRequest = { addCustOpen = false },
      containerColor = CardSurface,
      title = { Text("Add Customer Account", color = TextPrimary, fontWeight = FontWeight.Bold) },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = newCustName, onValueChange = { newCustName = it }, label = { Text("Customer Name") }, singleLine = true)
          OutlinedTextField(value = newCustPhone, onValueChange = { newCustPhone = it }, label = { Text("Phone (Optional)") }, singleLine = true)
        }
      },
      confirmButton = {
        Button(
          onClick = {
            if (newCustName.isNotBlank()) {
              onCreateCustomer(newCustName, newCustPhone)
              newCustName = ""
              newCustPhone = ""
              addCustOpen = false
            }
          },
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) { Text("Save Customer") }
      },
      dismissButton = { OutlinedButton(onClick = { addCustOpen = false }) { Text("Cancel") } },
    )
  }
}

/**
 * Receipt confirmation modal allowing phone-only shops to share itemized bills directly
 * via WhatsApp / SMS / Android Print without hardware cables.
 */
@Composable
fun ReceiptShareDialog(
  shareText: String,
  onDismiss: () -> Unit,
) {
  val context = LocalContext.current
  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    title = { Text("Sale Completed", color = BrandTeal, fontWeight = FontWeight.Bold) },
    text = {
      Surface(color = BrandTealSoft, shape = RoundedCornerShape(10.dp)) {
        Text(shareText, color = TextPrimary, fontSize = 12.sp, modifier = Modifier.padding(12.dp))
      }
    },
    confirmButton = {
      Button(
        onClick = {
          val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, shareText)
          }
          context.startActivity(Intent.createChooser(intent, "Share PasalOS Bill"))
          onDismiss()
        },
        colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
      ) {
        Icon(Icons.Rounded.Share, null)
        Text("Share Receipt", fontWeight = FontWeight.SemiBold)
      }
    },
    dismissButton = { OutlinedButton(onClick = onDismiss) { Text("Done", color = TextSecondary) } },
  )
}
