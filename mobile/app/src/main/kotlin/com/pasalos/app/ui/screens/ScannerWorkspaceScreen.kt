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
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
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
import com.pasalos.app.model.MobileAppProfile
import com.pasalos.app.model.MobileWorkflowMode
import com.pasalos.app.ui.components.CameraScannerViewport
import com.pasalos.app.ui.components.CatalogPickerDialog
import com.pasalos.app.ui.components.CheckoutBottomPanel
import com.pasalos.app.ui.components.KhataAndTodayPanel
import com.pasalos.app.ui.components.MobilePaymentQrDialog
import com.pasalos.app.ui.components.MobileReceiptDialog
import com.pasalos.app.ui.components.ReceiptShareDialog
import com.pasalos.app.ui.components.ReticleOverlay
import com.pasalos.app.ui.components.StockInModalDialog
import com.pasalos.app.ui.components.StoreQrSetupDialog
import com.pasalos.app.ui.components.WebBridgeBottomPanel
import com.pasalos.app.ui.theme.AmberPulse
import com.pasalos.app.ui.theme.BorderSlate
import com.pasalos.app.ui.theme.BrandTeal
import com.pasalos.app.ui.theme.BrandTealSoft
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
 * Primary authenticated PasalOS mobile HUD supporting dual profiles:
 * Phone POS (standalone Billing + Catalog + Stock-In + Khata) and Fast Web Scan Mode (desktop bridge).
 */
@Composable
fun ScannerWorkspaceScreen(
  state: PasalOsUiState,
  viewModel: MainViewModel,
) {
  val isModalOpen = state.pendingStockInLookup != null ||
    state.showCatalogSheet ||
    state.lastSaleShareText != null ||
    state.pendingQrPaymentMethod != null ||
    state.showReceiptDialog ||
    state.showQrSetupDialog
  val storeName = state.activeStore?.storeName ?: "PasalOS"
  val isPharmacy = state.activeStore?.enableBatchExpiry == true || state.activeStore?.sector == "PHARMACY"
  val isWholesaleEnabled = state.activeStore?.enableWholesale == true ||
    state.activeStore?.sector == "CLOTHING" ||
    state.activeStore?.sector == "STATIONERY"
  val isFastWebMode = state.appProfile == MobileAppProfile.FAST_WEB_SCAN
  val visibleTabs = if (isFastWebMode) listOf(MobileWorkflowMode.WEB_BRIDGE) else MobileWorkflowMode.entries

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
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Surface(
              onClick = {
                viewModel.setAppProfile(
                  if (isFastWebMode) MobileAppProfile.ALL_IN_ONE else MobileAppProfile.FAST_WEB_SCAN,
                )
              },
              color = if (isFastWebMode) BrandTealSoft else MutedSurface,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, if (isFastWebMode) BrandTeal else BorderSlate),
            ) {
              Text(
                if (isFastWebMode) "Desktop Scan" else "Phone POS",
                color = if (isFastWebMode) BrandTeal else TextPrimary,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
              )
            }
            Surface(
              onClick = viewModel::cycleFlashMode,
              color = MutedSurface,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, BorderSlate),
            ) {
              Row(modifier = Modifier.padding(horizontal = 7.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.FlashOn, null, tint = if (state.telemetry.autoTorchActive) AmberPulse else TextSecondary)
                Text(state.flashMode.label, color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Medium)
              }
            }
            Surface(
              onClick = viewModel::toggleCameraStandby,
              color = if (state.isCameraStandby) MutedSurface else BrandTealSoft,
              shape = RoundedCornerShape(8.dp),
              border = BorderStroke(1.dp, if (state.isCameraStandby) BorderSlate else BrandTeal),
            ) {
              Row(modifier = Modifier.padding(horizontal = 7.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(
                  if (state.isCameraStandby) Icons.Rounded.PlayArrow else Icons.Rounded.Pause,
                  contentDescription = "Camera Power",
                  tint = if (state.isCameraStandby) TextSecondary else BrandTeal,
                )
                Text(
                  if (state.isCameraStandby) "Cam Off" else "Cam On",
                  color = if (state.isCameraStandby) TextSecondary else BrandTeal,
                  fontSize = 10.sp,
                  fontWeight = FontWeight.SemiBold,
                )
              }
            }
            IconButton(onClick = viewModel::signOut) {
              Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = "Sign Out", tint = TextSecondary)
            }
          }
        }

        if (visibleTabs.size > 1) {
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            visibleTabs.forEach { mode ->
              val selected = state.workflowMode == mode
              Surface(
                onClick = { viewModel.setWorkflowMode(mode) },
                modifier = Modifier.weight(1f),
                color = if (selected) BrandTeal else MutedSurface,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, if (selected) BrandTeal else BorderSlate),
              ) {
                Box(modifier = Modifier.padding(vertical = 7.dp), contentAlignment = Alignment.Center) {
                  Text(
                    mode.label,
                    color = if (selected) Color.White else TextSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                  )
                }
              }
            }
          }
        }
      }
    }

    if (state.workflowMode == MobileWorkflowMode.KHATA) {
      Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        KhataAndTodayPanel(
          metrics = state.metrics,
          customers = state.customers,
          busy = state.actionBusy,
          onCollectUdharo = viewModel::collectCustomerUdharo,
          onCreateCustomer = viewModel::createCustomer,
        )
      }
    } else {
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
          if (state.capturingStoreQr) {
            Surface(
              onClick = viewModel::cancelStoreQrCapture,
              color = BrandTeal,
              shape = RoundedCornerShape(10.dp),
            ) {
              Text(
                "Scanning Shop Fonepay / Bank QR — Tap to Cancel",
                color = Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
              )
            }
          }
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
          priceTier = state.priceTier,
          showWholesaleToggle = isWholesaleEnabled,
          discountAmount = state.discountAmount,
          autoShowReceipt = state.autoShowReceipt,
          hasLastReceipt = state.lastCompletedReceipt != null,
          customers = state.customers,
          selectedCustomerId = state.selectedCustomerId,
          busy = state.actionBusy,
          onSetPriceTier = viewModel::setPriceTier,
          onSetDiscount = viewModel::setCheckoutDiscount,
          onToggleAutoShowReceipt = viewModel::toggleAutoShowReceipt,
          onOpenLastReceipt = viewModel::openLastReceipt,
          onOpenQrSetup = viewModel::openQrSetupDialog,
          onSelectCustomer = viewModel::selectCheckoutCustomer,
          onOpenCatalog = { viewModel.setCatalogSheetVisible(true) },
          onChangeQty = viewModel::changeCartQty,
          onCheckout = viewModel::requestCheckoutOrQr,
        )
        MobileWorkflowMode.WEB_BRIDGE -> WebBridgeBottomPanel(
          sessions = state.sessions,
          selectedSessionId = state.selectedSessionId,
          wsConnected = state.wsConnected,
          webCartSnapshot = state.webCartSnapshot,
          lastScanned = state.lastScannedText,
          onSelectSession = viewModel::selectWebSession,
          onReconnect = viewModel::reconnectActiveSession,
          onRemoteAction = viewModel::sendRemoteAction,
        )
        MobileWorkflowMode.STOCK_IN -> Surface(
          modifier = Modifier.fillMaxWidth(),
          color = CardSurface,
          border = BorderStroke(1.dp, BorderSlate),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Text(
              text = state.lastScannedText?.let { "Stock-In Ready • $it" } ?: "Scan barcode or pick item to restock",
              color = TextPrimary,
              fontSize = 12.sp,
              modifier = Modifier.weight(1f),
            )
            OutlinedButton(
              onClick = { viewModel.setCatalogSheetVisible(true) },
              border = BorderStroke(1.dp, BorderSlate),
            ) {
              Icon(Icons.Rounded.Search, null, tint = BrandTeal)
              Text("Pick Item", color = BrandTeal, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
          }
        }
        MobileWorkflowMode.KHATA -> Unit
      }
    }
  }

  if (state.showCatalogSheet) {
    CatalogPickerDialog(
      products = state.products,
      priceTier = state.priceTier,
      isStockMode = state.workflowMode == MobileWorkflowMode.STOCK_IN,
      busy = state.actionBusy,
      onSelectForCart = { p -> viewModel.setCatalogSheetVisible(false); viewModel.addProductToCart(p) },
      onSelectForStock = { p -> viewModel.openProductStockSheet(p) },
      onSeedStarter = viewModel::seedStarterCatalog,
      onDismiss = { viewModel.setCatalogSheetVisible(false) },
    )
  }

  state.pendingStockInLookup?.let { lookup ->
    StockInModalDialog(
      lookup = lookup,
      isPharmacy = isPharmacy,
      showWholesaleFields = isWholesaleEnabled,
      suppliers = state.suppliers,
      existingProducts = state.products,
      busy = state.actionBusy,
      onDismiss = viewModel::dismissStockInSheet,
      onSubmitNewOrRestock = { name, sell, qty, cost, supId, batch, exp, wholesale, variant ->
        viewModel.submitStockIn(lookup, name, sell, qty, cost, supId, batch, exp, wholesale, variant)
      },
      onLinkExisting = { prod, addQty ->
        viewModel.linkBarcodeToExistingProduct(prod, lookup.barcode, addQty)
      },
    )
  }

  if (state.pendingQrPaymentMethod != null && state.activeStore != null) {
    MobilePaymentQrDialog(
      store = state.activeStore,
      cart = state.cart,
      priceTier = state.priceTier,
      discountAmount = state.discountAmount,
      busy = state.actionBusy,
      onConfirmPaid = viewModel::confirmQrCheckout,
      onOpenQrSetup = {
        viewModel.dismissQrPaymentModal()
        viewModel.openQrSetupDialog()
      },
      onDismiss = viewModel::dismissQrPaymentModal,
    )
  }

  if (state.showReceiptDialog && state.lastCompletedReceipt != null) {
    MobileReceiptDialog(
      receipt = state.lastCompletedReceipt,
      onDismiss = viewModel::dismissReceiptDialog,
    )
  }

  if (state.showQrSetupDialog && state.activeStore != null) {
    StoreQrSetupDialog(
      store = state.activeStore,
      scannedPayload = state.capturedStoreQrPayload,
      busy = state.actionBusy,
      onScanStandeeQr = viewModel::startStoreQrCapture,
      onSave = viewModel::saveStoreQrSettings,
      onDismiss = viewModel::dismissQrSetupDialog,
    )
  }

  state.lastSaleShareText?.let { text ->
    ReceiptShareDialog(shareText = text, onDismiss = viewModel::dismissShareText)
  }
}
