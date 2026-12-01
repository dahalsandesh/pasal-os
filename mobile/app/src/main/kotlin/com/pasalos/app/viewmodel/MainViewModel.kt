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
import com.pasalos.app.model.EvMode
import com.pasalos.app.model.FlashMode
import com.pasalos.app.model.FocusRingState
import com.pasalos.app.model.MobileCartItem
import com.pasalos.app.model.MobileWorkflowMode
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.QuickProductCreateDto
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.StockInLineDto
import com.pasalos.app.model.StockInRequestDto
import com.pasalos.app.model.StoreSummaryDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.model.TelemetryState
import com.pasalos.app.scanner.DetectedBarcode
import com.pasalos.app.scanner.ScanDeduplicator
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class PasalOsUiState(
  val serverUrl: String = AuthStore.DEFAULT_EMULATOR_API_URL,
  val session: AuthSessionDto? = null,
  val activeStore: StoreSummaryDto? = null,
  val workflowMode: MobileWorkflowMode = MobileWorkflowMode.CHECKOUT,
  val authBusy: Boolean = false,
  val authError: String? = null,
  val statusBanner: String? = null,
  val errorBanner: String? = null,
  val cart: List<MobileCartItem> = emptyList(),
  val customers: List<CustomerDto> = emptyList(),
  val suppliers: List<SupplierDto> = emptyList(),
  val sessions: List<ScanSessionDto> = emptyList(),
  val selectedSessionId: String? = null,
  val pendingStockInLookup: BarcodeLookupDto? = null,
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
 * Single ViewModel coordinating native PasalOS authentication, camera vision controls,
 * and all 3 retail mobile workflows: Mobile Checkout, Stock-In, and Stream to Web POS.
 */
class MainViewModel(application: Application) : AndroidViewModel(application) {
  private val authStore = AuthStore(application)
  private val api = PasalOsApiClient(authStore)
  private val feedback = ScanFeedbackManager(application)
  private val deduplicator = ScanDeduplicator()

  private val _uiState = MutableStateFlow(PasalOsUiState())
  val uiState: StateFlow<PasalOsUiState> = _uiState.asStateFlow()

  private var lastActivityMs = SystemClock.elapsedRealtime()

  init {
    viewModelScope.launch {
      authStore.serverBaseUrlFlow.collect { url -> _uiState.update { it.copy(serverUrl = url) } }
    }
    viewModelScope.launch {
      authStore.sessionFlow.collect { session ->
        val storeId = authStore.getActiveStoreId()
        val store = session?.stores?.firstOrNull { it.storeId == storeId } ?: session?.stores?.firstOrNull()
        _uiState.update { it.copy(session = session, activeStore = store) }
        if (session != null && store != null) refreshStoreContext(store)
      }
    }
    viewModelScope.launch {
      authStore.workflowModeFlow.collect { mode -> _uiState.update { it.copy(workflowMode = mode) } }
    }
    startIdleMonitor()
  }

  private fun startIdleMonitor() {
    viewModelScope.launch {
      while (true) {
        delay(3_000L)
        val s = _uiState.value
        if (s.session != null && !s.isCameraStandby && (SystemClock.elapsedRealtime() - lastActivityMs) > 45_000L) {
          _uiState.update { it.copy(isCameraStandby = true) }
        }
      }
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
    viewModelScope.launch {
      authStore.clearSession()
      _uiState.update { it.copy(cart = emptyList(), pendingStockInLookup = null, errorBanner = null, statusBanner = null) }
    }
  }

  fun switchStore(store: StoreSummaryDto) {
    viewModelScope.launch {
      authStore.setActiveStoreId(store.storeId)
      _uiState.update { it.copy(activeStore = store, cart = emptyList(), pendingStockInLookup = null) }
      refreshStoreContext(store)
    }
  }

  fun setWorkflowMode(mode: MobileWorkflowMode) {
    viewModelScope.launch {
      authStore.setWorkflowMode(mode)
      _uiState.update { it.copy(workflowMode = mode, errorBanner = null, statusBanner = null) }
    }
  }

  fun selectWebSession(sessionId: String) {
    _uiState.update { it.copy(selectedSessionId = sessionId) }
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
    viewModelScope.launch {
      when (state.workflowMode) {
        MobileWorkflowMode.WEB_BRIDGE -> pushToWebPos(detected.code, detected.format)
        MobileWorkflowMode.CHECKOUT -> lookupAndAddCheckout(detected.code)
        MobileWorkflowMode.STOCK_IN -> lookupForStockIn(detected.code)
      }
    }
  }

  private suspend fun pushToWebPos(barcode: String, format: String) {
    val sessionId = _uiState.value.selectedSessionId
    if (sessionId == null) {
      _uiState.update { it.copy(errorBanner = "Create/open a counter in Web POS first") }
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
          _uiState.update { it.copy(errorBanner = "Item $barcode not in store inventory") }
          return@onSuccess
        }
        addProductToCart(prod)
        _uiState.update { it.copy(statusBanner = "Added ${prod.name}") }
      }
      .onFailure { err -> _uiState.update { it.copy(errorBanner = err.message ?: "Lookup failed") } }
  }

  private suspend fun lookupForStockIn(barcode: String) {
    runCatching { api.lookupBarcode(barcode) }
      .onSuccess { res ->
        _uiState.update { it.copy(pendingStockInLookup = res, isHoldLocked = true) }
      }
      .onFailure { err -> _uiState.update { it.copy(errorBanner = err.message ?: "Lookup failed") } }
  }

  private fun addProductToCart(product: ProductDto) {
    _uiState.update { state ->
      val idx = state.cart.indexOfFirst { it.product.id == product.id }
      val nextCart = if (idx >= 0) {
        state.cart.mapIndexed { i, item -> if (i == idx) item.copy(quantity = item.quantity + 1) else item }
      } else {
        state.cart + MobileCartItem(product = product, quantity = 1)
      }
      state.copy(cart = nextCart)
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

  fun completeMobileCheckout(paymentMethod: String, customerId: String?) {
    val lines = _uiState.value.cart
    if (lines.isEmpty()) return
    viewModelScope.launch {
      runCatching {
        api.checkoutSale(
          CheckoutRequestDto(
            items = lines.map { CheckoutLineDto(it.product.id, it.quantity.toDouble()) },
            paymentMethod = paymentMethod,
            customerId = customerId,
          ),
        )
      }.onSuccess { sale ->
        _uiState.update {
          it.copy(
            cart = emptyList(),
            statusBanner = "Sold Estimate #${sale.invoiceNumber} (NPR ${sale.totalAmount})",
            errorBanner = null,
          )
        }
      }.onFailure { err ->
        _uiState.update { it.copy(errorBanner = err.message ?: "Checkout error") }
      }
    }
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
  ) {
    viewModelScope.launch {
      runCatching {
        val productId = lookup.product?.id ?: api.createQuickProduct(
          QuickProductCreateDto(
            sku = "MOB-${lookup.barcode.takeLast(6)}",
            barcode = lookup.barcode,
            name = productName.ifBlank { "Item ${lookup.barcode}" },
            costPrice = unitCost,
            sellingPrice = sellingPrice,
            totalStock = 0.0,
          ),
        ).id

        api.stockIn(
          StockInRequestDto(
            supplierId = supplierId,
            items = listOf(StockInLineDto(productId, quantity, unitCost, batchNumber, expiryDate)),
          ),
        )
      }.onSuccess {
        _uiState.update {
          it.copy(
            pendingStockInLookup = null,
            isHoldLocked = false,
            statusBanner = "Stock-In logged (+$quantity)",
            errorBanner = null,
          )
        }
      }.onFailure { err ->
        _uiState.update { it.copy(errorBanner = err.message ?: "Stock-In error") }
      }
    }
  }

  fun dismissStockInSheet() {
    _uiState.update { it.copy(pendingStockInLookup = null, isHoldLocked = false) }
  }

  fun refreshStoreContext(store: StoreSummaryDto) {
    viewModelScope.launch {
      val customers = if (store.role != "INVENTORY") runCatching { api.listCustomers() }.getOrDefault(emptyList()) else emptyList()
      val suppliers = if (store.role != "CASHIER") runCatching { api.listSuppliers() }.getOrDefault(emptyList()) else emptyList()
      val sessions = runCatching { api.listScanSessions() }.getOrDefault(emptyList())
      _uiState.update {
        it.copy(
          customers = customers,
          suppliers = suppliers,
          sessions = sessions,
          selectedSessionId = it.selectedSessionId?.takeIf { id -> sessions.any { s -> s.id == id } }
            ?: sessions.firstOrNull()?.id,
        )
      }
    }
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
    feedback.release()
    super.onCleared()
  }
}
