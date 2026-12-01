package com.pasalos.app.data

import com.pasalos.app.model.AuthSessionDto
import com.pasalos.app.model.BarcodeLookupDto
import com.pasalos.app.model.CheckoutRequestDto
import com.pasalos.app.model.CustomerDto
import com.pasalos.app.model.CustomerListResponseDto
import com.pasalos.app.model.LoginRequestDto
import com.pasalos.app.model.ProductDto
import com.pasalos.app.model.PushScanRequestDto
import com.pasalos.app.model.PushScanResponseDto
import com.pasalos.app.model.QuickProductCreateDto
import com.pasalos.app.model.RefreshRequestDto
import com.pasalos.app.model.SaleResponseDto
import com.pasalos.app.model.ScanSessionDto
import com.pasalos.app.model.ScanSessionListResponseDto
import com.pasalos.app.model.StockInRequestDto
import com.pasalos.app.model.SupplierDto
import com.pasalos.app.model.SupplierListResponseDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

@Serializable
private data class ApiErrorBody(val message: String? = null)

/**
 * OkHttp REST client talking natively to PasalOS backend via Bearer JWT + X-Store-ID,
 * transparently refreshing expired access tokens once before bubbling an auth failure.
 */
class PasalOsApiClient(private val authStore: AuthStore) {
  private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
  private val mediaJson = "application/json; charset=utf-8".toMediaType()
  private val client = OkHttpClient.Builder()
    .connectTimeout(5, TimeUnit.SECONDS)
    .readTimeout(8, TimeUnit.SECONDS)
    .writeTimeout(8, TimeUnit.SECONDS)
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

    if (requireAuth) {
      val token = authStore.getAccessToken() ?: throw IllegalStateException("Please sign in first")
      builder.header("Authorization", "Bearer $token")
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
      if (response.code == 401 && requireAuth && retryRefresh && refreshAccessToken(base)) {
        return@withContext executeRaw(path, method, bodyJson, requireAuth, retryRefresh = false, decode)
      }
      if (!response.isSuccessful) {
        val msg = runCatching { json.decodeFromString<ApiErrorBody>(raw).message }.getOrNull()
        throw IllegalStateException(msg ?: "API error (${response.code})")
      }
      decode(raw)
    }
  }

  private suspend fun refreshAccessToken(base: String): Boolean {
    val refresh = authStore.getRefreshToken() ?: return false
    val body = json.encodeToString(RefreshRequestDto(refresh)).toRequestBody(mediaJson)
    val req = Request.Builder().url("$base/auth/refresh/").post(body).build()
    return runCatching {
      client.newCall(req).execute().use { res ->
        if (!res.isSuccessful) {
          authStore.clearSession()
          return false
        }
        val session = json.decodeFromString<AuthSessionDto>(res.body.string())
        authStore.saveSession(session)
        true
      }
    }.getOrDefault(false)
  }
}
