package com.pasalos.app.viewmodel

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.pasalos.app.data.AuthStore
import com.pasalos.app.data.PasalOsApiClient
import com.pasalos.app.feedback.ScanFeedbackManager
import com.pasalos.app.model.AuthSessionDto
import com.pasalos.app.model.BarcodeFormatMode
import com.pasalos.app.model.BarcodeLookupDto
import com.pasalos.app.model.CameraCapabilities
import com.pasalos.app.model.CameraPowerProfile
import com.pasalos.app.model.CheckoutLineDto
import com.pasalos.app.model.CheckoutRequestDto
import com.pasalos.app.model.ContrastMode
import com.pasalos.app.model.CustomerDto
import com.pasalos.app.model.DashboardMetricsDto
import com.pasalos.app.model.FlashMode
import com.pasalos.app.model.FocusRingState
import com.pasalos.app.model.LiveCartSnapshotDto
import com.pasalos.app.model.MobileAppProfile
import com.pasalos.app.model.MobileCartItem
import com.pasalos.app.model.MobileCompletedReceipt
import com.pasalos.app.model.MobileWorkflowMode
import com.pasalos.app.model.PatchProductDto
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.QuickProductCreateDto
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.StockInLineDto
import com.pasalos.app.model.StockInRequestDto
import com.pasalos.app.model.StoreSettingsPatchDto
import com.pasalos.app.model.StoreSummaryDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.model.TelemetryState
import com.pasalos.app.model.WsIncomingEnvelopeDto
import com.pasalos.app.scanner.DetectedBarcode
import com.pasalos.app.scanner.ScanDeduplicator
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

data class PasalOsUiState(
  val serverUrl: String = AuthStore.DEFAULT_CLOUD_API_URL,
  val session: AuthSessionDto? = null,
  val activeStore: StoreSummaryDto? = null,
  val appProfile: MobileAppProfile = MobileAppProfile.ALL_IN_ONE,
  val workflowMode: MobileWorkflowMode = MobileWorkflowMode.CHECKOUT,
  val authBusy: Boolean = false,
  val actionBusy: Boolean = false,
  val authError: String? = null,
  val statusBanner: String? = null,
  val errorBanner: String? = null,
  val products: List<ProductDto> = emptyList(),
  val cart: List<MobileCartItem> = emptyList(),
  val priceTier: String = "RETAIL",
  val discountAmount: Double = 0.0,
  val autoShowReceipt: Boolean = true,
  val selectedCustomerId: String? = null,
  val pendingQrPaymentMethod: String? = null,
  val lastCompletedReceipt: MobileCompletedReceipt? = null,
  val showReceiptDialog: Boolean = false,
  val showQrSetupDialog: Boolean = false,
  val capturingStoreQr: Boolean = false,
  val capturedStoreQrPayload: String? = null,
  val lastSaleShareText: String? = null,
  val customers: List<CustomerDto> = emptyList(),
  val suppliers: List<SupplierDto> = emptyList(),
  val metrics: DashboardMetricsDto? = null,
  val sessions: List<ScanSessionDto> = emptyList(),
  val selectedSessionId: String? = null,
  val wsConnected: Boolean = false,
  val webCartSnapshot: LiveCartSnapshotDto? = null,
  val pendingStockInLookup: BarcodeLookupDto? = null,
  val pendingAddToCartAfterStockIn: Boolean = false,
  val showCatalogSheet: Boolean = false,
  val scanQualityHint: String? = null,
  val capabilities: CameraCapabilities = CameraCapabilities(),
  val telemetry: TelemetryState = TelemetryState(),
  val desiredZoomRatio: Float = 1.5f,
  val manualZoomNonce: Long = 0L,
  val resetItemNonce: Long = 0L,
  val focusTriggerNonce: Long = 0L,
  val scanPulseTimestampMs: Long = 0L,
  val flashMode: FlashMode = FlashMode.AUTO,
  val formatMode: BarcodeFormatMode = BarcodeFormatMode.AUTO_1D_PRIORITY,
  val contrastMode: ContrastMode = ContrastMode.AUTO,
  val powerProfile: CameraPowerProfile = CameraPowerProfile.BATTERY_SAVER,
  val isHoldLocked: Boolean = false,
  val isCameraStandby: Boolean = false,
  val focusRing: FocusRingState? = null,
  val lastScannedText: String? = null,
)

/**
 * ViewModel coordinating mobile POS, barcode linking, starter seeding, WebSocket counter sync,
 * remote Web POS billing triggers, and standalone Khata / Store workflows.
 */
class MainViewModel(application: Application) : AndroidViewModel(application) {
  private val authStore = AuthStore(application)
  private val api = PasalOsApiClient(authStore)
  private val feedback = ScanFeedbackManager(application)
  private val deduplicator = ScanDeduplicator()
  private val wsJson = Json { ignoreUnknownKeys = true }

  private val _uiState = MutableStateFlow(PasalOsUiState())
  val uiState: StateFlow<PasalOsUiState> = _uiState.asStateFlow()

  private var lastActivityMs = SystemClock.elapsedRealtime()
  private var isAppForeground = true
  private var counterSocket: WebSocket? = null
  private var wsReconnectJob: Job? = null

  init {
    viewModelScope.launch {
      authStore.serverBaseUrlFlow.collect { url -> _uiState.update { it.copy(serverUrl = url) } }
    }
    viewModelScope.launch {
      authStore.sessionFlow.collect { session ->
        val storeId = authStore.getActiveStoreId()
        val store = session?.stores?.firstOrNull { it.storeId == storeId } ?: session?.stores?.firstOrNull()
        _uiState.update { it.copy(session = session, activeStore = store) }
        if (session != null && store != null) refreshStoreContext(store) else closeCounterSocket()
      }
    }
    viewModelScope.launch {
      authStore.workflowModeFlow.collect { mode -> _uiState.update { it.copy(workflowMode = mode) } }
    }
    viewModelScope.launch {
      authStore.appProfileFlow.collect { profile ->
        _uiState.update { it.copy(appProfile = profile) }
      }
    }
    viewModelScope.launch {
      authStore.autoShowReceiptFlow.collect { enabled ->
        _uiState.update { it.copy(autoShowReceipt = enabled) }
      }
    }
    startIdleMonitor()
  }

  private fun isWebBridgeNeeded(state: PasalOsUiState = _uiState.value): Boolean =
    state.appProfile == MobileAppProfile.FAST_WEB_SCAN || state.workflowMode == MobileWorkflowMode.WEB_BRIDGE

  private fun startIdleMonitor() {
    viewModelScope.launch {
      while (true) {
        delay(3_000L)
        val s = _uiState.value
        val needsCam = s.workflowMode != MobileWorkflowMode.KHATA && !s.showCatalogSheet
        if (needsCam && s.session != null && !s.isCameraStandby && (SystemClock.elapsedRealtime() - lastActivityMs) > 15_000L) {
          _uiState.update { it.copy(isCameraStandby = true) }
        }
      }
    }
  }

  fun onAppForegroundChanged(inForeground: Boolean) {
    isAppForeground = inForeground
    if (!inForeground) {
      closeCounterSocket()
      _uiState.update { it.copy(isCameraStandby = true) }
    } else {
      lastActivityMs = SystemClock.elapsedRealtime()
      if (isWebBridgeNeeded()) {
        _uiState.value.activeStore?.let { store ->
          _uiState.value.selectedSessionId?.let { sid -> connectCounterSocket(sid, store.storeId) }
        }
      }
    }
  }

  fun toggleCameraStandby() {
    lastActivityMs = SystemClock.elapsedRealtime()
    _uiState.update {
      val nextStandby = !it.isCameraStandby
      it.copy(isCameraStandby = nextStandby, isHoldLocked = false, resetItemNonce = if (!nextStandby) it.resetItemNonce + 1 else it.resetItemNonce)
    }
  }

  fun wakeCamera() {
    lastActivityMs = SystemClock.elapsedRealtime()
    _uiState.update { it.copy(isCameraStandby = false, isHoldLocked = false, resetItemNonce = it.resetItemNonce + 1) }
  }

  fun signIn(serverUrl: String, email: String, password: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(authBusy = true, authError = null) }
      runCatching { api.login(serverUrl, email, password) }
        .onFailure { err -> _uiState.update { it.copy(authBusy = false, authError = err.message ?: "Login failed") } }
        .onSuccess { _uiState.update { it.copy(authBusy = false, authError = null) } }
    }
  }

  fun signOut() {
    closeCounterSocket()
    viewModelScope.launch {
      authStore.clearSession()
      _uiState.update {
        it.copy(cart = emptyList(), products = emptyList(), pendingStockInLookup = null, errorBanner = null, statusBanner = null)
      }
    }
  }

  fun switchStore(store: StoreSummaryDto) {
    viewModelScope.launch {
      authStore.setActiveStoreId(store.storeId)
      _uiState.update {
        it.copy(
          activeStore = store,
          cart = emptyList(),
          priceTier = "RETAIL",
          pendingQrPaymentMethod = null,
          lastCompletedReceipt = null,
          showReceiptDialog = false,
          pendingStockInLookup = null,
          webCartSnapshot = null,
        )
      }
      refreshStoreContext(store)
    }
  }

  fun setAppProfile(profile: MobileAppProfile) {
    viewModelScope.launch {
      authStore.setAppProfile(profile)
      val nextMode = if (profile == MobileAppProfile.FAST_WEB_SCAN) MobileWorkflowMode.WEB_BRIDGE else _uiState.value.workflowMode
      authStore.setWorkflowMode(nextMode)
      _uiState.update { it.copy(appProfile = profile, workflowMode = nextMode, showCatalogSheet = false) }
      if (profile == MobileAppProfile.FAST_WEB_SCAN || nextMode == MobileWorkflowMode.WEB_BRIDGE) {
        reconnectActiveSession()
      } else {
        closeCounterSocket()
      }
    }
  }

  fun setWorkflowMode(mode: MobileWorkflowMode) {
    viewModelScope.launch {
      authStore.setWorkflowMode(mode)
      _uiState.update { it.copy(workflowMode = mode, errorBanner = null, statusBanner = null) }
      if (mode == MobileWorkflowMode.WEB_BRIDGE || _uiState.value.appProfile == MobileAppProfile.FAST_WEB_SCAN) {
        reconnectActiveSession()
      } else {
        closeCounterSocket()
      }
    }
  }

  fun setCatalogSheetVisible(visible: Boolean) {
    _uiState.update { it.copy(showCatalogSheet = visible) }
  }

  fun selectWebSession(sessionId: String) {
    _uiState.update { it.copy(selectedSessionId = sessionId) }
    val storeId = _uiState.value.activeStore?.storeId ?: return
    connectCounterSocket(sessionId, storeId)
  }

  fun reconnectActiveSession() {
    val store = _uiState.value.activeStore ?: return
    refreshStoreContext(store)
  }

  fun cycleFlashMode() {
    val next = when (_uiState.value.flashMode) {
      FlashMode.AUTO -> FlashMode.ON
      FlashMode.ON -> FlashMode.OFF
      FlashMode.OFF -> FlashMode.AUTO
    }
    _uiState.update { it.copy(flashMode = next) }
  }

  fun toggleHoldMode() {
    lastActivityMs = SystemClock.elapsedRealtime()
    _uiState.update { it.copy(isHoldLocked = !it.isHoldLocked, resetItemNonce = it.resetItemNonce + 1) }
  }

  fun onManualZoom(ratio: Float) {
    lastActivityMs = SystemClock.elapsedRealtime()
    _uiState.update { it.copy(desiredZoomRatio = ratio, manualZoomNonce = it.manualZoomNonce + 1) }
  }

  fun onAutoZoom(ratio: Float) {
    _uiState.update { it.copy(desiredZoomRatio = ratio) }
  }

  fun onCapabilitiesUpdated(caps: CameraCapabilities) {
    _uiState.update { it.copy(capabilities = caps) }
  }

  fun onTelemetryUpdated(t: TelemetryState) {
    _uiState.update { it.copy(telemetry = t) }
  }

  fun onAdaptiveEvUpdated(steps: Int) {
    _uiState.update { it.copy(capabilities = it.capabilities.copy(activeEvIndex = steps)) }
  }

  fun onFrameBarcodesObserved(observed: Set<Pair<String, String>>, nowMs: Long) {
    deduplicator.notifyFrameBarcodes(observed, nowMs)
  }

  fun onBarcodeDetected(detected: DetectedBarcode) {
    val nowMs = SystemClock.elapsedRealtime()
    if (!deduplicator.shouldAccept(detected.code, detected.format, nowMs)) return

    lastActivityMs = nowMs
    feedback.triggerScanFeedback(beep = true, vibrate = true)
    _uiState.update {
      it.copy(
        scanPulseTimestampMs = nowMs,
        lastScannedText = "${detected.code} (${detected.decodeLatencyMs}ms)",
        errorBanner = null,
      )
    }

    val state = _uiState.value
    if (state.capturingStoreQr) {
      _uiState.update {
        it.copy(
          capturingStoreQr = false,
          formatMode = BarcodeFormatMode.AUTO_1D_PRIORITY,
          capturedStoreQrPayload = detected.code,
          showQrSetupDialog = true,
          statusBanner = "Captured Payment QR (${detected.code.length} chars)",
        )
      }
      return
    }

    viewModelScope.launch {
      when (state.workflowMode) {
        MobileWorkflowMode.WEB_BRIDGE -> pushToWebPos(detected.code, detected.format)
        MobileWorkflowMode.CHECKOUT -> lookupAndAddCheckout(detected.code)
        MobileWorkflowMode.STOCK_IN -> lookupForStockIn(detected.code, addToCartAfter = false)
        MobileWorkflowMode.KHATA -> Unit
      }
    }
  }

  private suspend fun pushToWebPos(barcode: String, format: String) {
    var sessionId = _uiState.value.selectedSessionId
    if (sessionId == null) {
      sessionId = runCatching { api.ensureActiveSession().id }.getOrNull()
      if (sessionId != null) {
        _uiState.update { it.copy(selectedSessionId = sessionId) }
        _uiState.value.activeStore?.let { connectCounterSocket(sessionId, it.storeId) }
      }
    }
    if (sessionId == null) {
      _uiState.update { it.copy(errorBanner = "Could not open Web POS counter") }
      return
    }
    if (_uiState.value.wsConnected && counterSocket?.send("""{"type":"scan_push","barcode":"$barcode","format":"$format"}""") == true) {
      _uiState.update { it.copy(statusBanner = "Streamed live via WebSocket: $barcode") }
      return
    }
    runCatching { api.pushScan(sessionId, barcode, format) }
      .onSuccess { res ->
        val label = res.lookup.product?.name ?: res.lookup.globalSuggestion?.name ?: barcode
        _uiState.update { it.copy(statusBanner = "Sent to Web POS: $label") }
      }
      .onFailure { err -> _uiState.update { it.copy(errorBanner = err.message ?: "Push failed") } }
  }

  private suspend fun lookupAndAddCheckout(barcode: String) {
    runCatching { api.lookupBarcode(barcode) }
      .onSuccess { res ->
        val prod = res.product
        if (prod == null) {
          _uiState.update {
            it.copy(
              pendingStockInLookup = res,
              pendingAddToCartAfterStockIn = true,
              isHoldLocked = true,
              statusBanner = "New barcode $barcode — add or link item",
            )
          }
          return@onSuccess
        }
        val stock = prod.totalStock.toDoubleOrNull() ?: 0.0
        if (stock <= 0.0) {
          _uiState.update {
            it.copy(
              pendingStockInLookup = res,
              pendingAddToCartAfterStockIn = true,
              isHoldLocked = true,
              errorBanner = "${prod.name} has 0 stock — add opening stock first",
            )
          }
          return@onSuccess
        }
        addProductToCart(prod)
        _uiState.update { it.copy(statusBanner = "Added ${prod.name}") }
      }
      .onFailure { err -> _uiState.update { it.copy(errorBanner = err.message ?: "Lookup failed") } }
  }

  private suspend fun lookupForStockIn(barcode: String, addToCartAfter: Boolean) {
    runCatching { api.lookupBarcode(barcode) }
      .onSuccess { res ->
        _uiState.update {
          it.copy(
            pendingStockInLookup = res,
            pendingAddToCartAfterStockIn = addToCartAfter,
            isHoldLocked = true,
          )
        }
      }
      .onFailure { err -> _uiState.update { it.copy(errorBanner = err.message ?: "Lookup failed") } }
  }

  fun addProductToCart(product: ProductDto) {
    val stock = product.totalStock.toDoubleOrNull() ?: 0.0
    if (stock <= 0.0) {
      _uiState.update {
        it.copy(
          pendingStockInLookup = BarcodeLookupDto(
            barcode = product.barcode ?: product.sku,
            foundInStore = true,
            source = "STORE_INVENTORY",
            product = product,
          ),
          pendingAddToCartAfterStockIn = true,
          errorBanner = "${product.name} has 0 stock — add stock to sell",
        )
      }
      return
    }
    _uiState.update { state ->
      val idx = state.cart.indexOfFirst { it.product.id == product.id }
      val nextCart = if (idx >= 0) {
        state.cart.mapIndexed { i, item -> if (i == idx) item.copy(quantity = item.quantity + 1) else item }
      } else {
        state.cart + MobileCartItem(product = product, quantity = 1)
      }
      state.copy(cart = nextCart, errorBanner = null, statusBanner = "Added ${product.name}")
    }
  }

  fun changeCartQty(productId: String, delta: Int) {
    _uiState.update { state ->
      val next = state.cart.mapNotNull { item ->
        if (item.product.id != productId) item
        else (item.quantity + delta).takeIf { it > 0 }?.let { item.copy(quantity = it) }
      }
      state.copy(cart = next)
    }
  }

  fun selectCheckoutCustomer(customerId: String?) {
    _uiState.update { it.copy(selectedCustomerId = customerId) }
  }

  fun setPriceTier(tier: String) {
    _uiState.update { it.copy(priceTier = if (tier == "WHOLESALE") "WHOLESALE" else "RETAIL") }
  }

  fun setCheckoutDiscount(amount: Double) {
    _uiState.update { it.copy(discountAmount = amount.coerceAtLeast(0.0)) }
  }

  fun toggleAutoShowReceipt() {
    val next = !_uiState.value.autoShowReceipt
    viewModelScope.launch { authStore.setAutoShowReceipt(next) }
  }

  fun openLastReceipt() {
    if (_uiState.value.lastCompletedReceipt != null) {
      _uiState.update { it.copy(showReceiptDialog = true) }
    }
  }

  fun dismissReceiptDialog() {
    _uiState.update { it.copy(showReceiptDialog = false) }
  }

  fun requestCheckoutOrQr(paymentMethod: String) {
    if (_uiState.value.cart.isEmpty()) return
    if (paymentMethod == "QR_DIGITAL") {
      _uiState.update { it.copy(pendingQrPaymentMethod = "QR_DIGITAL") }
    } else {
      completeMobileCheckout(paymentMethod, _uiState.value.selectedCustomerId)
    }
  }

  fun dismissQrPaymentModal() {
    _uiState.update { it.copy(pendingQrPaymentMethod = null) }
  }

  fun confirmQrCheckout() {
    _uiState.update { it.copy(pendingQrPaymentMethod = null) }
    completeMobileCheckout("QR_DIGITAL", _uiState.value.selectedCustomerId)
  }

  fun openQrSetupDialog() {
    _uiState.update {
      it.copy(showQrSetupDialog = true, capturingStoreQr = false, capturedStoreQrPayload = null)
    }
  }

  fun dismissQrSetupDialog() {
    _uiState.update {
      it.copy(showQrSetupDialog = false, capturingStoreQr = false, formatMode = BarcodeFormatMode.AUTO_1D_PRIORITY)
    }
  }

  fun startStoreQrCapture() {
    _uiState.update {
      it.copy(
        showQrSetupDialog = false,
        capturingStoreQr = true,
        isHoldLocked = false,
        formatMode = BarcodeFormatMode.ONE_D_AND_2D,
        workflowMode = MobileWorkflowMode.CHECKOUT,
        statusBanner = "Aim camera at your shop Fonepay / Bank QR standee",
      )
    }
  }

  fun cancelStoreQrCapture() {
    _uiState.update {
      it.copy(
        capturingStoreQr = false,
        showQrSetupDialog = true,
        formatMode = BarcodeFormatMode.AUTO_1D_PRIORITY,
      )
    }
  }

  fun saveStoreQrSettings(
    providerLabel: String,
    bankName: String,
    bankAccountName: String,
    bankAccountNumber: String,
    qrMerchantCode: String,
    autoFillRemarks: Boolean,
  ) {
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching {
        val raw = api.updateStoreSettings(
          StoreSettingsPatchDto(
            qrProviderLabel = providerLabel.trim().ifEmpty { "Fonepay / NepalQR" },
            bankName = bankName.trim(),
            bankAccountName = bankAccountName.trim(),
            bankAccountNumber = bankAccountNumber.trim(),
            qrMerchantCode = qrMerchantCode.trim(),
            qrAutoFillRemarks = autoFillRemarks,
          ),
        )
        val currentSession = _uiState.value.session
        val existingStore = _uiState.value.activeStore
        val updatedSummary = existingStore?.copy(
          storeName = raw.name,
          qrMerchantCode = raw.qrMerchantCode,
          qrProviderLabel = raw.qrProviderLabel,
          bankName = raw.bankName,
          bankAccountName = raw.bankAccountName,
          bankAccountNumber = raw.bankAccountNumber,
          qrAutoFillRemarks = raw.qrAutoFillRemarks,
          receiptFooter = raw.receiptFooter,
        )
        if (currentSession != null && updatedSummary != null) {
          val updatedStores = currentSession.stores.map {
            if (it.storeId == updatedSummary.storeId) updatedSummary else it
          }
          authStore.saveSession(currentSession.copy(stores = updatedStores), updatedSummary.storeId)
        }
        updatedSummary
      }.onSuccess { updated ->
        _uiState.update {
          it.copy(
            actionBusy = false,
            activeStore = updated ?: it.activeStore,
            showQrSetupDialog = false,
            capturingStoreQr = false,
            capturedStoreQrPayload = null,
            statusBanner = "Saved Payment QR & Bank details",
          )
        }
      }.onFailure { err ->
        _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Failed to save QR settings") }
      }
    }
  }

  fun completeMobileCheckout(paymentMethod: String, customerId: String?) {
    val state = _uiState.value
    val lines = state.cart
    if (lines.isEmpty()) return
    val tier = state.priceTier
    val storeObj = state.activeStore ?: StoreSummaryDto(
      storeId = "",
      storeName = "PasalOS",
      sector = "GENERAL",
      role = "OWNER",
    )
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching {
        api.checkoutSale(
          CheckoutRequestDto(
            items = lines.map { CheckoutLineDto(it.product.id, it.quantity.toDouble()) },
            paymentMethod = paymentMethod,
            discount = state.discountAmount,
            customerId = customerId ?: _uiState.value.selectedCustomerId,
            priceTier = tier,
          ),
        )
      }.onSuccess { sale ->
        val receipt = MobileCompletedReceipt(
          invoiceNumber = sale.invoiceNumber,
          paymentMethod = paymentMethod,
          totalAmount = sale.totalAmount,
          priceTier = tier,
          lines = lines,
          store = storeObj,
        )
        _uiState.update {
          it.copy(
            actionBusy = false,
            cart = emptyList(),
            discountAmount = 0.0,
            selectedCustomerId = null,
            pendingQrPaymentMethod = null,
            lastCompletedReceipt = receipt,
            showReceiptDialog = it.autoShowReceipt,
            lastSaleShareText = null,
            statusBanner = "Sold Estimate #${sale.invoiceNumber} (NPR ${sale.totalAmount})",
            errorBanner = null,
          )
        }
        notifyWebStoreSync("SALE")
        _uiState.value.activeStore?.let { refreshStoreContext(it) }
      }.onFailure { err ->
        _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Checkout error") }
      }
    }
  }

  fun dismissShareText() {
    _uiState.update { it.copy(lastSaleShareText = null) }
  }

  fun submitStockIn(
    lookup: BarcodeLookupDto,
    productName: String,
    sellingPrice: Double,
    quantity: Double,
    unitCost: Double,
    supplierId: String?,
    batchNumber: String?,
    expiryDate: String?,
    wholesalePrice: Double? = null,
    variant: String = "",
  ) {
    val addAfter = _uiState.value.pendingAddToCartAfterStockIn
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching {
        var productObj = lookup.product
        if (productObj == null) {
          productObj = api.createQuickProduct(
            QuickProductCreateDto(
              sku = "MOB-${lookup.barcode.takeLast(6)}",
              barcode = lookup.barcode,
              name = productName.ifBlank { "Item ${lookup.barcode}" },
              costPrice = unitCost,
              sellingPrice = sellingPrice,
              wholesalePrice = wholesalePrice,
              variant = variant.trim(),
              totalStock = 0.0,
            ),
          )
        }
        api.stockIn(
          StockInRequestDto(
            supplierId = supplierId,
            items = listOf(StockInLineDto(productObj.id, quantity, unitCost, batchNumber, expiryDate)),
          ),
        )
        productObj.copy(totalStock = ((productObj.totalStock.toDoubleOrNull() ?: 0.0) + quantity).toString())
      }.onSuccess { updatedProduct ->
        _uiState.update {
          it.copy(
            actionBusy = false,
            pendingStockInLookup = null,
            pendingAddToCartAfterStockIn = false,
            isHoldLocked = false,
            statusBanner = "Stock saved (+$quantity) for ${updatedProduct.name}",
            errorBanner = null,
          )
        }
        if (addAfter) addProductToCart(updatedProduct)
        notifyWebStoreSync("INVENTORY")
        _uiState.value.activeStore?.let { refreshStoreContext(it) }
      }.onFailure { err ->
        _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Stock-In failed") }
      }
    }
  }

  fun linkBarcodeToExistingProduct(
    product: ProductDto,
    barcode: String,
    addStockQty: Double,
  ) {
    val addAfter = _uiState.value.pendingAddToCartAfterStockIn
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching {
        val currentStock = product.totalStock.toDoubleOrNull() ?: 0.0
        val updated = api.patchProduct(
          product.id,
          PatchProductDto(
            barcode = barcode,
            totalStock = if (addStockQty > 0.0) currentStock + addStockQty else null,
          ),
        )
        updated
      }.onSuccess { updated ->
        _uiState.update {
          it.copy(
            actionBusy = false,
            pendingStockInLookup = null,
            pendingAddToCartAfterStockIn = false,
            isHoldLocked = false,
            statusBanner = "Linked barcode $barcode -> ${updated.name}",
            errorBanner = null,
          )
        }
        if (addAfter) addProductToCart(updated)
        notifyWebStoreSync("INVENTORY")
        _uiState.value.activeStore?.let { refreshStoreContext(it) }
      }.onFailure { err ->
        _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Barcode link failed") }
      }
    }
  }

  fun openProductStockSheet(product: ProductDto) {
    _uiState.update {
      it.copy(
        pendingStockInLookup = BarcodeLookupDto(
          barcode = product.barcode ?: product.sku,
          foundInStore = true,
          source = "STORE_INVENTORY",
          product = product,
        ),
        pendingAddToCartAfterStockIn = false,
        showCatalogSheet = false,
      )
    }
  }

  fun seedStarterCatalog() {
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching { api.seedStarterCatalog() }
        .onSuccess { res ->
          _uiState.update {
            it.copy(actionBusy = false, statusBanner = "Loaded ${res.created} starter items")
          }
          notifyWebStoreSync("INVENTORY")
          _uiState.value.activeStore?.let { refreshStoreContext(it) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Seed failed") }
        }
    }
  }

  fun collectCustomerUdharo(customerId: String, amount: Double) {
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching { api.settleCustomerUdharo(customerId, amount, "CASH") }
        .onSuccess {
          _uiState.update { it.copy(actionBusy = false, statusBanner = "Collected NPR ${"%.2f".format(amount)} Udharo") }
          _uiState.value.activeStore?.let { refreshStoreContext(it) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Collect failed") }
        }
    }
  }

  fun createCustomer(name: String, phone: String) {
    if (name.isBlank()) return
    viewModelScope.launch {
      _uiState.update { it.copy(actionBusy = true, errorBanner = null) }
      runCatching { api.createCustomer(name, phone) }
        .onSuccess { c ->
          _uiState.update {
            it.copy(actionBusy = false, selectedCustomerId = c.id, statusBanner = "Added customer ${c.name}")
          }
          _uiState.value.activeStore?.let { refreshStoreContext(it) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(actionBusy = false, errorBanner = err.message ?: "Failed to add customer") }
        }
    }
  }

  fun sendRemoteAction(action: String, productId: String? = null, paymentMethod: String? = null) {
    val payload = buildString {
      append("""{"type":"remote_action","action":"$action"""")
      if (productId != null) append(""","productId":"$productId"""")
      if (paymentMethod != null) append(""","paymentMethod":"$paymentMethod"""")
      append("}")
    }
    val sent = counterSocket?.send(payload) == true
    if (!sent) {
      _uiState.update { it.copy(errorBanner = "WebSocket reconnecting — tap Sync Counter") }
      reconnectActiveSession()
    } else {
      _uiState.update { it.copy(statusBanner = "Sent command ($action) to Web POS") }
    }
  }

  private fun notifyWebStoreSync(kind: String) {
    counterSocket?.send("""{"type":"store_sync","kind":"$kind"}""")
  }

  fun dismissStockInSheet() {
    _uiState.update {
      it.copy(pendingStockInLookup = null, pendingAddToCartAfterStockIn = false, isHoldLocked = false)
    }
  }

  fun refreshStoreContext(store: StoreSummaryDto) {
    viewModelScope.launch {
      val products = runCatching { api.listProducts() }.getOrDefault(emptyList())
      val customers = if (store.role != "INVENTORY") runCatching { api.listCustomers() }.getOrDefault(emptyList()) else emptyList()
      val suppliers = if (store.role != "CASHIER" && store.role != "ACCOUNTANT") runCatching { api.listSuppliers() }.getOrDefault(emptyList()) else emptyList()
      val metrics = runCatching { api.getDashboardMetrics() }.getOrNull()
      val activeSession = runCatching { api.ensureActiveSession() }.getOrNull()
      val sessions = runCatching { api.listScanSessions() }.getOrDefault(emptyList())
        .let { list ->
          if (activeSession != null && list.none { it.id == activeSession.id }) listOf(activeSession) + list else list
        }
      val nextSessionId = _uiState.value.selectedSessionId?.takeIf { id -> sessions.any { s -> s.id == id } }
        ?: activeSession?.id
        ?: sessions.firstOrNull()?.id

      _uiState.update {
        it.copy(
          products = products,
          customers = customers,
          suppliers = suppliers,
          metrics = metrics,
          sessions = sessions,
          selectedSessionId = nextSessionId,
        )
      }
      if (nextSessionId != null && isAppForeground && isWebBridgeNeeded()) {
        connectCounterSocket(nextSessionId, store.storeId)
      } else {
        closeCounterSocket()
      }
    }
  }

  private fun connectCounterSocket(sessionId: String, storeId: String) {
    if (!isAppForeground || !isWebBridgeNeeded()) return
    closeCounterSocket()
    wsReconnectJob?.cancel()
    viewModelScope.launch {
      counterSocket = api.openCounterWebSocket(
        sessionId = sessionId,
        storeId = storeId,
        listener = object : WebSocketListener() {
          override fun onOpen(webSocket: WebSocket, response: Response) {
            _uiState.update { it.copy(wsConnected = true) }
          }

          override fun onMessage(webSocket: WebSocket, text: String) {
            runCatching { wsJson.decodeFromString<WsIncomingEnvelopeDto>(text) }.getOrNull()?.let { env ->
              when (env.type) {
                "connected" -> _uiState.update { it.copy(wsConnected = true, webCartSnapshot = env.cartState ?: it.webCartSnapshot) }
                "cart_sync" -> _uiState.update { it.copy(webCartSnapshot = env.cart ?: it.webCartSnapshot) }
              }
            }
          }

          override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            _uiState.update { it.copy(wsConnected = false) }
            if (code != 1000 && isAppForeground && isWebBridgeNeeded()) {
              scheduleWsReconnect(sessionId, storeId)
            }
          }

          override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            _uiState.update { it.copy(wsConnected = false) }
            if (isAppForeground && isWebBridgeNeeded()) {
              scheduleWsReconnect(sessionId, storeId)
            }
          }
        },
      )
    }
  }

  private fun scheduleWsReconnect(sessionId: String, storeId: String) {
    wsReconnectJob?.cancel()
    wsReconnectJob = viewModelScope.launch {
      delay(4_000L)
      if (isAppForeground && isWebBridgeNeeded() && _uiState.value.session != null && _uiState.value.selectedSessionId == sessionId) {
        connectCounterSocket(sessionId, storeId)
      }
    }
  }

  private fun closeCounterSocket() {
    wsReconnectJob?.cancel()
    counterSocket?.close(1000, "switch")
    counterSocket = null
    _uiState.update { it.copy(wsConnected = false) }
  }

  fun triggerVolumeScanPulse() {
    lastActivityMs = SystemClock.elapsedRealtime()
    _uiState.update { it.copy(isCameraStandby = false, focusTriggerNonce = it.focusTriggerNonce + 1) }
  }

  fun onTapFocus(x: Float, y: Float) {
    _uiState.update { it.copy(focusRing = FocusRingState(x, y, SystemClock.elapsedRealtime())) }
  }

  fun onQualityHintChanged(hint: String?) {
    _uiState.update { it.copy(scanQualityHint = hint) }
  }

  override fun onCleared() {
    closeCounterSocket()
    feedback.release()
    super.onCleared()
  }
}
