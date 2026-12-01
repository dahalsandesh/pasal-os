package com.pasalos.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.pasalos.app.R
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.SurfaceCanvas
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary

@Composable
fun CameraPermissionScreen(
  permanentlyDenied: Boolean,
  onRequestPermission: () -> Unit,
  onOpenAppSettings: () -> Unit,
) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(SurfaceCanvas)
      .statusBarsPadding()
      .navigationBarsPadding()
      .padding(24.dp),
    contentAlignment = Alignment.Center,
  ) {
    Column(
      modifier = Modifier.fillMaxWidth(),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Image(
        painter = painterResource(id = R.drawable.ic_lumascan_logo),
        contentDescription = "PasalOS Scanner",
        modifier = Modifier.size(84.dp),
      )

      Text(
        "PasalOS Vision Scanner",
        style = MaterialTheme.typography.headlineMedium,
        color = TextPrimary,
        textAlign = TextAlign.Center,
      )
      Text(
        "Grant Camera access to scan retail barcodes for Mobile Checkout, Stock-In, and live Web POS sync.",
        style = MaterialTheme.typography.bodyMedium,
        color = TextSecondary,
        textAlign = TextAlign.Center,
      )

      Surface(
        modifier = Modifier.fillMaxWidth(),
        color = CardSurface,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, BorderSlate),
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          FeatureItem("LumaScan Optical Core", "Y-plane grayscale rescue and multi-frame consensus")
          FeatureItem("Three Retail Workflows", "Mobile Billing, Stock-In, and Web POS Bridge")
        }
      }

      Spacer(modifier = Modifier.height(4.dp))

      if (permanentlyDenied) {
        Button(
          onClick = onOpenAppSettings,
          modifier = Modifier.fillMaxWidth().height(50.dp),
          shape = RoundedCornerShape(12.dp),
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) {
          Icon(Icons.Rounded.Settings, null)
          Spacer(modifier = Modifier.size(8.dp))
          Text("Open Android Settings", fontWeight = FontWeight.SemiBold)
        }
        OutlinedButton(onClick = onRequestPermission, modifier = Modifier.fillMaxWidth()) {
          Text("Retry Prompt", color = TextSecondary)
        }
      } else {
        Button(
          onClick = onRequestPermission,
          modifier = Modifier.fillMaxWidth().height(50.dp),
          shape = RoundedCornerShape(12.dp),
          colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
        ) {
          Icon(Icons.Rounded.CameraAlt, null)
          Spacer(modifier = Modifier.size(8.dp))
          Text("Enable Camera Scanner", fontWeight = FontWeight.SemiBold)
        }
      }
    }
  }
}

@Composable
private fun FeatureItem(title: String, detail: String) {
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
    Box(modifier = Modifier.size(width = 5.dp, height = 26.dp).background(BrandTeal, RoundedCornerShape(4.dp)))
    Column {
      Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
      Text(detail, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
    }
  }
}
