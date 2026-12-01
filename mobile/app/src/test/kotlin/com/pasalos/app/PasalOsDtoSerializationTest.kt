package com.pasalos.app.model

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PasalOsDtoSerializationTest {
  private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

  @Test
  fun parsesAuthSessionAndLookupContractsCleanly() {
    val authJson = """
      {
        "accessToken": "jwt-access",
        "refreshToken": "jwt-refresh",
        "user": {"id": "u1", "email": "pharmacy@pasalos.np", "name": "Aarav", "phone": "9841001122"},
        "stores": [{"storeId": "s1", "storeName": "Himalayan Care", "sector": "PHARMACY", "role": "OWNER"}]
      }
    """.trimIndent()
    val auth = json.decodeFromString<AuthSessionDto>(authJson)
    assertEquals("PHARMACY", auth.stores.first().sector)

    val lookupJson = """
      {
        "barcode": "8901725121211",
        "foundInStore": true,
        "source": "STORE_INVENTORY",
        "gs1OriginCountry": "India",
        "product": {
          "id": "p1", "sku": "PH-001", "barcode": "8901725121211",
          "name": "Cetamol 500mg", "sellingPrice": "25.00", "totalStock": "45.00"
        }
      }
    """.trimIndent()
    val lookup = json.decodeFromString<BarcodeLookupDto>(lookupJson)
    assertTrue(lookup.foundInStore)
    assertEquals("Cetamol 500mg", lookup.product?.name)

    val checkoutStr = json.encodeToString(
      CheckoutRequestDto(items = listOf(CheckoutLineDto("p1", 2.0)), paymentMethod = "CASH"),
    )
    assertTrue(checkoutStr.contains("PASALOS_MOBILE"))
  }
}
