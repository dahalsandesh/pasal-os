package com.pasalos.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pasalos.app.model.MobileWorkflowMode
import com.pasalos.app.ui.components.CameraScannerViewport
import com.pasalos.app.ui.components.CheckoutBottomPanel
import com.pasalos.app.ui.components.ReticleOverlay
import com.pasalos.app.ui.components.StockInModalDialog
import com.pasalos.app.ui.components.WebBridgeBottomPanel
import com.pasalos.app.ui.theme.AmberPulse
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.CardSurface
import com.pasalos.app.ui.theme.CrimsonAlert
import com.pasalos.app.ui.theme.MutedSurface
import com.pasalos.app.ui.theme.OverlayDark
import com.pasalos.app.ui.theme.ScanEmerald
import com.pasalos.app.ui.theme.SurfaceCanvas
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary
import com.pasalos.app.viewmodel.MainViewModel
import com.pasalos.app.viewmodel.PasalOsUiState

/**
 * Primary authenticated PasalOS optical HUD combining the CameraX LumaScan viewfinder
 * with workflow switching (Checkout / Stock-In / Stream to Web POS).
 */
@Composable
fun ScannerWorkspaceScreen(
  state: PasalOsUiState,
  viewModel: MainViewModel,
) {
  val isModalOpen = state.pendingStockInLookup != null
  val storeName = state.activeStore?.storeName ?: "PasalOS"
  val isPharmacy = state.activeStore?.sector == "PHARMACY"

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(SurfaceCanvas)
      .navigationBarsPadding(),
  ) {
    Surface(color = CardSurface, border = BorderStroke(1.dp, BorderSlate)) {
      Column(
        modifier = Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(storeName, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 1)
            Text(
              "${state.activeStore?.sector ?: ""} • ${state.activeStore?.role ?: ""}",
              color = BrandTeal,
              fontWeight = FontWeight.Medium,
              fontSize = 11.sp,
            )
          }
          Row(verticalAlignment = Alignment.CenterVertically) {
            Surface(
              onClick = viewModel::cycleFlashMode,
              color = MutedSurface,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, BorderSlate),
            ) {
              Row(modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.FlashOn, null, tint = if (state.telemetry.autoTorchActive) AmberPulse else TextSecondary)
                Text(state.flashMode.label, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Medium)
              }
            }
            IconButton(onClick = viewModel::toggleHoldMode) {
              Icon(
                if (state.isHoldLocked) Icons.Rounded.PlayArrow else Icons.Rounded.Pause,
                contentDescription = "Hold",
                tint = TextPrimary,
              )
            }
            IconButton(onClick = viewModel::signOut) {
              Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = "Sign Out", tint = TextSecondary)
            }
          }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          MobileWorkflowMode.entries.forEach { mode ->
            val selected = state.workflowMode == mode
            Surface(
              onClick = { viewModel.setWorkflowMode(mode) },
              modifier = Modifier.weight(1f),
              color = if (selected) BrandTeal else MutedSurface,
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, if (selected) BrandTeal else BorderSlate),
            ) {
              Box(modifier = Modifier.padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
                Text(
                  mode.label,
                  color = if (selected) Color.White else TextSecondary,
                  fontSize = 12.sp,
                  fontWeight = FontWeight.SemiBold,
                )
              }
            }
          }
        }
      }
    }

    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
      CameraScannerViewport(
        desiredZoomRatio = state.desiredZoomRatio,
        manualZoomNonce = state.manualZoomNonce,
        cameraPowerProfile = state.powerProfile,
        flashMode = state.flashMode,
        contrastMode = state.contrastMode,
        capabilities = state.capabilities,
        barcodeFormatMode = state.formatMode,
        isHoldLocked = state.isHoldLocked,
        isAnalysisPaused = state.isHoldLocked || isModalOpen || state.isCameraStandby,
        isCameraUnbound = state.isCameraStandby,
        focusTriggerNonce = state.focusTriggerNonce,
        resetItemNonce = state.resetItemNonce,
        desiredEvIndex = state.capabilities.activeEvIndex,
        onManualZoomChanged = viewModel::onManualZoom,
        onAutoZoomRequested = viewModel::onAutoZoom,
        onCapabilitiesResolved = viewModel::onCapabilitiesUpdated,
        onBarcodeDetected = viewModel::onBarcodeDetected,
        onFrameBarcodesObserved = viewModel::onFrameBarcodesObserved,
        onTelemetryUpdated = viewModel::onTelemetryUpdated,
        onAdaptiveEvChanged = viewModel::onAdaptiveEvUpdated,
        onScanQualityHint = viewModel::onQualityHintChanged,
        onTapFocus = { pos: Offset -> viewModel.onTapFocus(pos.x, pos.y) },
        onTapWhileHold = viewModel::wakeCamera,
      )

      ReticleOverlay(
        formatMode = state.formatMode,
        isHoldLocked = state.isHoldLocked,
        scanPulseTimestampMs = state.scanPulseTimestampMs,
        focusRing = state.focusRing,
      )

      if (state.isCameraStandby) {
        Box(
          modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.65f)),
          contentAlignment = Alignment.Center,
        ) {
          Button(
            onClick = viewModel::wakeCamera,
            colors = ButtonDefaults.buttonColors(containerColor = BrandTeal, contentColor = Color.White),
          ) { Text("Camera Standby — Tap to Scan", fontWeight = FontWeight.SemiBold) }
        }
      }

      Column(
        modifier = Modifier.align(Alignment.TopCenter).padding(top = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        state.scanQualityHint?.let { hint ->
          Surface(color = OverlayDark, shape = RoundedCornerShape(10.dp)) {
            Text(hint, color = Color(0xFFFCD34D), fontSize = 11.sp, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp))
          }
        }
        state.errorBanner?.let { err ->
          Surface(color = CrimsonAlert, shape = RoundedCornerShape(10.dp)) {
            Text(err, color = Color.White, fontSize = 11.sp, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp))
          }
        }
        state.statusBanner?.let { msg ->
          Surface(color = OverlayDark, shape = RoundedCornerShape(10.dp)) {
            Text(msg, color = ScanEmerald, fontSize = 11.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp))
          }
        }
      }
    }

    when (state.workflowMode) {
      MobileWorkflowMode.CHECKOUT -> CheckoutBottomPanel(
        cart = state.cart,
        onChangeQty = viewModel::changeCartQty,
        onCheckout = { method -> viewModel.completeMobileCheckout(method, null) },
      )
      MobileWorkflowMode.WEB_BRIDGE -> WebBridgeBottomPanel(
        sessions = state.sessions,
        selectedSessionId = state.selectedSessionId,
        lastScanned = state.lastScannedText,
        onSelectSession = viewModel::selectWebSession,
      )
      MobileWorkflowMode.STOCK_IN -> Surface(
        modifier = Modifier.fillMaxWidth(),
        color = CardSurface,
        border = BorderStroke(1.dp, BorderSlate),
      ) {
        Text(
          text = state.lastScannedText?.let { "Stock-In Ready • Last: $it" } ?: "Aim camera at product barcode to log Stock-In",
          color = TextPrimary,
          fontSize = 13.sp,
          modifier = Modifier.padding(16.dp),
        )
      }
    }
  }

  state.pendingStockInLookup?.let { lookup ->
    StockInModalDialog(
      lookup = lookup,
      isPharmacy = isPharmacy,
      suppliers = state.suppliers,
      onDismiss = viewModel::dismissStockInSheet,
      onSubmit = { name, sell, qty, cost, supId, batch, exp ->
        viewModel.submitStockIn(lookup, name, sell, qty, cost, supId, batch, exp)
      },
    )
  }
}
