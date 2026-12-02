package com.pasalos.app.data

import com.pasalos.app.model.AuthSessionDto
import com.pasalos.app.model.BarcodeLookupDto
import com.pasalos.app.model.CheckoutRequestDto
import com.pasalos.app.model.CustomerCreateRequestDto
import com.pasalos.app.model.CustomerDto
import com.pasalos.app.model.CustomerListResponseDto
import com.pasalos.app.model.DashboardMetricsDto
import com.pasalos.app.model.LoginRequestDto
import com.pasalos.app.model.PatchProductDto
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.ProductListResponseDto
import com.pasalos.app.model.PushScanRequestDto
import com.pasalos.app.model.PushScanResponseDto
import com.pasalos.app.model.QuickProductCreateDto
import com.pasalos.app.model.RefreshRequestDto
import com.pasalos.app.model.SaleResponseDto
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.ScanSessionListResponseDto
import com.pasalos.app.model.SettleUdharoRequestDto
import com.pasalos.app.model.StarterSeedResponseDto
import com.pasalos.app.model.StockInRequestDto
import com.pasalos.app.model.StoreRawDto
import com.pasalos.app.model.StoreSettingsEnvelopeDto
import com.pasalos.app.model.StoreSettingsPatchDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.model.SupplierListResponseDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

@Serializable
private data class ApiErrorBody(val message: String? = null)

/**
 * Thread-safe OkHttp REST + WebSocket client with Mutex-guarded token refresh that ONLY
 * signs out on explicit 401/403 invalid refresh tokens — never on Render 502/503 cold starts.
 */
class PasalOsApiClient(private val authStore: AuthStore) {
  @OptIn(ExperimentalSerializationApi::class)
  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
    explicitNulls = false
  }
  private val mediaJson = "application/json; charset=utf-8".toMediaType()
  private val refreshMutex = Mutex()
  private val client = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(25, TimeUnit.SECONDS)
    .writeTimeout(25, TimeUnit.SECONDS)
    .pingInterval(15, TimeUnit.SECONDS)
    .build()

  suspend fun login(serverBaseUrl: String, email: String, password: String): AuthSessionDto {
    authStore.saveServerUrl(serverBaseUrl)
    val payload = json.encodeToString(LoginRequestDto(email.trim(), password))
    val session = executeRaw(
      path = "/auth/login/",
      method = "POST",
      bodyJson = payload,
      requireAuth = false,
      retryRefresh = false,
      decode = { json.decodeFromString<AuthSessionDto>(it) },
    )
    authStore.saveSession(session)
    return session
  }

  suspend fun listProducts(): List<ProductDto> {
    return executeRaw("/products/", "GET", null) {
      json.decodeFromString<ProductListResponseDto>(it).items
    }
  }

  suspend fun seedStarterCatalog(): StarterSeedResponseDto {
    return executeRaw("/products/seed-starter/", "POST", "{}") {
      json.decodeFromString<StarterSeedResponseDto>(it)
    }
  }

  suspend fun lookupBarcode(barcode: String): BarcodeLookupDto {
    val encoded = URLEncoder.encode(barcode.trim(), "UTF-8")
    return executeRaw("/products/lookup/?barcode=$encoded", "GET", null) {
      json.decodeFromString<BarcodeLookupDto>(it)
    }
  }

  suspend fun createQuickProduct(req: QuickProductCreateDto): ProductDto {
    return executeRaw("/products/", "POST", json.encodeToString(req)) {
      json.decodeFromString<ProductDto>(it)
    }
  }

  suspend fun patchProduct(productId: String, req: PatchProductDto): ProductDto {
    return executeRaw("/products/$productId/", "PATCH", json.encodeToString(req)) {
      json.decodeFromString<ProductDto>(it)
    }
  }

  suspend fun updateStoreSettings(patch: StoreSettingsPatchDto): StoreRawDto {
    return executeRaw("/store/settings/", "PATCH", json.encodeToString(patch)) {
      json.decodeFromString<StoreSettingsEnvelopeDto>(it).store
    }
  }

  suspend fun checkoutSale(req: CheckoutRequestDto): SaleResponseDto {
    return executeRaw("/sales/checkout/", "POST", json.encodeToString(req)) {
      json.decodeFromString<SaleResponseDto>(it)
    }
  }

  suspend fun stockIn(req: StockInRequestDto) {
    executeRaw("/stock-in/", "POST", json.encodeToString(req)) { Unit }
  }

  suspend fun listSuppliers(): List<SupplierDto> {
    return executeRaw("/suppliers/", "GET", null) {
      json.decodeFromString<SupplierListResponseDto>(it).suppliers
    }
  }

  suspend fun listCustomers(): List<CustomerDto> {
    return executeRaw("/customers/", "GET", null) {
      json.decodeFromString<CustomerListResponseDto>(it).customers
    }
  }

  suspend fun settleCustomerUdharo(customerId: String, amount: Double, method: String = "CASH") {
    val body = json.encodeToString(SettleUdharoRequestDto(amount, method))
    executeRaw("/customers/$customerId/settle-udharo/", "POST", body) { Unit }
  }

  suspend fun createCustomer(name: String, phone: String): CustomerDto {
    val body = json.encodeToString(CustomerCreateRequestDto(name.trim(), phone.trim()))
    return executeRaw("/customers/", "POST", body) {
      json.decodeFromString<CustomerDto>(it)
    }
  }

  suspend fun getDashboardMetrics(): DashboardMetricsDto {
    return executeRaw("/reports/dashboard/", "GET", null) {
      json.decodeFromString<DashboardMetricsDto>(it)
    }
  }

  suspend fun ensureActiveSession(): ScanSessionDto {
    return executeRaw("/sessions/active/", "POST", "{}") {
      json.decodeFromString<ScanSessionDto>(it)
    }
  }

  suspend fun listScanSessions(): List<ScanSessionDto> {
    return executeRaw("/sessions/", "GET", null) {
      json.decodeFromString<ScanSessionListResponseDto>(it).sessions
    }
  }

  suspend fun pushScan(sessionId: String, barcode: String, format: String): PushScanResponseDto {
    val body = json.encodeToString(PushScanRequestDto(sessionId, barcode, format))
    return executeRaw("/scans/push/", "POST", body) {
      json.decodeFromString<PushScanResponseDto>(it)
    }
  }

  suspend fun openCounterWebSocket(
    sessionId: String,
    storeId: String,
    listener: WebSocketListener,
  ): WebSocket? = withContext(Dispatchers.IO) {
    val base = authStore.getServerUrl().trimEnd('/')
    val token = authStore.getAccessToken() ?: return@withContext null
    val wsBase = when {
      base.startsWith("https://") -> "wss://${base.removePrefix("https://")}"
      base.startsWith("http://") -> "ws://${base.removePrefix("http://")}"
      else -> base
    }
    val url = "$wsBase/sessions/$sessionId/ws/?token=${URLEncoder.encode(token, "UTF-8")}&storeId=${URLEncoder.encode(storeId, "UTF-8")}"
    val req = Request.Builder().url(url).build()
    client.newWebSocket(req, listener)
  }

  private suspend fun <T> executeRaw(
    path: String,
    method: String,
    bodyJson: String?,
    requireAuth: Boolean = true,
    retryRefresh: Boolean = true,
    decode: (String) -> T,
  ): T = withContext(Dispatchers.IO) {
    val base = authStore.getServerUrl().trimEnd('/')
    val builder = Request.Builder().url("$base$path")
    var usedToken: String? = null

    if (requireAuth) {
      usedToken = authStore.getAccessToken() ?: throw IllegalStateException("Please sign in first")
      builder.header("Authorization", "Bearer $usedToken")
      authStore.getActiveStoreId()?.let { builder.header("X-Store-ID", it) }
    }

    val requestBody = bodyJson?.toRequestBody(mediaJson)
    when (method) {
      "POST" -> builder.post(requestBody ?: "{}".toRequestBody(mediaJson))
      "PATCH" -> builder.patch(requestBody ?: "{}".toRequestBody(mediaJson))
      else -> builder.get()
    }

    client.newCall(builder.build()).execute().use { response ->
      val raw = response.body.string()
      if (response.code == 401 && requireAuth && retryRefresh && refreshAccessToken(base, usedToken)) {
        return@withContext executeRaw(path, method, bodyJson, requireAuth, retryRefresh = false, decode)
      }
      if (!response.isSuccessful) {
        val msg = runCatching { json.decodeFromString<ApiErrorBody>(raw).message }.getOrNull()
        throw IllegalStateException(msg ?: "API error (${response.code})")
      }
      decode(raw)
    }
  }

  private suspend fun refreshAccessToken(base: String, failedToken: String?): Boolean =
    refreshMutex.withLock {
      val latestToken = authStore.getAccessToken()
      if (failedToken != null && latestToken != null && latestToken != failedToken) {
        return true
      }
      val refresh = authStore.getRefreshToken() ?: return false
      val body = json.encodeToString(RefreshRequestDto(refresh)).toRequestBody(mediaJson)
      val req = Request.Builder().url("$base/auth/refresh/").post(body).build()
      return runCatching {
        client.newCall(req).execute().use { res ->
          if (res.code == 401 || res.code == 403) {
            authStore.clearSession()
            return false
          }
          if (!res.isSuccessful) {
            return false
          }
          val session = json.decodeFromString<AuthSessionDto>(res.body.string())
          authStore.saveSession(session)
          true
        }
      }.getOrDefault(false)
    }
}
