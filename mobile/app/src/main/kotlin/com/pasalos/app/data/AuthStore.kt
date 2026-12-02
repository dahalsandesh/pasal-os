package com.pasalos.app.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.pasalos.app.model.AuthSessionDto
import com.pasalos.app.model.MobileAppProfile
import com.pasalos.app.model.MobileWorkflowMode
import com.pasalos.app.model.StoreSummaryDto
import com.pasalos.app.model.UserDto
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.json.Json

private val Context.pasalDataStore by preferencesDataStore(name = "pasalos_auth_prefs")

/**
 * Encrypted-at-app-sandbox DataStore persisting server URL, JWT credentials,
 * selected tenant store, operation profile, and active workflow across restarts.
 */
class AuthStore(private val context: Context) {
  private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

  val serverBaseUrlFlow: Flow<String> = context.pasalDataStore.data.map { prefs ->
    prefs[KEY_SERVER_URL] ?: DEFAULT_CLOUD_API_URL
  }

  val sessionFlow: Flow<AuthSessionDto?> = context.pasalDataStore.data.map { prefs ->
    val access = prefs[KEY_ACCESS_TOKEN] ?: return@map null
    val refresh = prefs[KEY_REFRESH_TOKEN] ?: return@map null
    val userJson = prefs[KEY_USER_JSON] ?: return@map null
    val storesJson = prefs[KEY_STORES_JSON] ?: "[]"
    runCatching {
      AuthSessionDto(
        accessToken = access,
        refreshToken = refresh,
        user = json.decodeFromString<UserDto>(userJson),
        stores = json.decodeFromString<List<StoreSummaryDto>>(storesJson),
      )
    }.getOrNull()
  }

  val activeStoreIdFlow: Flow<String?> = context.pasalDataStore.data.map { prefs ->
    prefs[KEY_ACTIVE_STORE_ID]
  }

  val workflowModeFlow: Flow<MobileWorkflowMode> = context.pasalDataStore.data.map { prefs ->
    prefs[KEY_WORKFLOW]?.let { raw ->
      MobileWorkflowMode.entries.firstOrNull { it.name == raw }
    } ?: MobileWorkflowMode.CHECKOUT
  }

  val appProfileFlow: Flow<MobileAppProfile> = context.pasalDataStore.data.map { prefs ->
    prefs[KEY_APP_PROFILE]?.let { raw ->
      MobileAppProfile.entries.firstOrNull { it.name == raw }
    } ?: MobileAppProfile.ALL_IN_ONE
  }

  val autoShowReceiptFlow: Flow<Boolean> = context.pasalDataStore.data.map { prefs ->
    prefs[KEY_AUTO_SHOW_RECEIPT] ?: true
  }

  suspend fun getServerUrl(): String = serverBaseUrlFlow.first()

  suspend fun getAccessToken(): String? = context.pasalDataStore.data.first()[KEY_ACCESS_TOKEN]

  suspend fun getRefreshToken(): String? = context.pasalDataStore.data.first()[KEY_REFRESH_TOKEN]

  suspend fun getActiveStoreId(): String? = activeStoreIdFlow.first()

  suspend fun saveServerUrl(url: String) {
    val clean = url.trim().trimEnd('/')
    context.pasalDataStore.edit { it[KEY_SERVER_URL] = clean }
  }

  suspend fun saveSession(session: AuthSessionDto, preferredStoreId: String? = null) {
    context.pasalDataStore.edit { prefs ->
      prefs[KEY_ACCESS_TOKEN] = session.accessToken
      prefs[KEY_REFRESH_TOKEN] = session.refreshToken
      prefs[KEY_USER_JSON] = json.encodeToString(session.user)
      prefs[KEY_STORES_JSON] = json.encodeToString(session.stores)
      val currentId = prefs[KEY_ACTIVE_STORE_ID]
      val nextId = preferredStoreId
        ?: currentId?.takeIf { id -> session.stores.any { it.storeId == id } }
        ?: session.stores.firstOrNull()?.storeId
      if (nextId != null) prefs[KEY_ACTIVE_STORE_ID] = nextId
    }
  }

  suspend fun setActiveStoreId(storeId: String) {
    context.pasalDataStore.edit { it[KEY_ACTIVE_STORE_ID] = storeId }
  }

  suspend fun setWorkflowMode(mode: MobileWorkflowMode) {
    context.pasalDataStore.edit { it[KEY_WORKFLOW] = mode.name }
  }

  suspend fun setAppProfile(profile: MobileAppProfile) {
    context.pasalDataStore.edit { it[KEY_APP_PROFILE] = profile.name }
  }

  suspend fun setAutoShowReceipt(enabled: Boolean) {
    context.pasalDataStore.edit { it[KEY_AUTO_SHOW_RECEIPT] = enabled }
  }

  suspend fun clearSession() {
    context.pasalDataStore.edit { prefs ->
      prefs.remove(KEY_ACCESS_TOKEN)
      prefs.remove(KEY_REFRESH_TOKEN)
      prefs.remove(KEY_USER_JSON)
      prefs.remove(KEY_STORES_JSON)
      prefs.remove(KEY_ACTIVE_STORE_ID)
    }
  }

  companion object {
    const val DEFAULT_CLOUD_API_URL = "https://pasal-os.onrender.com/api/v1"
    const val DEFAULT_EMULATOR_API_URL = "http://10.0.2.2:4000/api/v1"
    private val KEY_SERVER_URL = stringPreferencesKey("server_url")
    private val KEY_ACCESS_TOKEN = stringPreferencesKey("access_token")
    private val KEY_REFRESH_TOKEN = stringPreferencesKey("refresh_token")
    private val KEY_USER_JSON = stringPreferencesKey("user_json")
    private val KEY_STORES_JSON = stringPreferencesKey("stores_json")
    private val KEY_ACTIVE_STORE_ID = stringPreferencesKey("active_store_id")
    private val KEY_WORKFLOW = stringPreferencesKey("workflow_mode")
    private val KEY_APP_PROFILE = stringPreferencesKey("app_profile")
    private val KEY_AUTO_SHOW_RECEIPT = booleanPreferencesKey("auto_show_receipt")
  }
}
