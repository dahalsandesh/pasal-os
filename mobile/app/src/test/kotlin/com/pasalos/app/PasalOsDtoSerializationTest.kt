package com.pasalos.app.model

import com.pasalos.app.util.EmvQrBuilder
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PasalOsDtoSerializationTest {
  @OptIn(ExperimentalSerializationApi::class)
  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
    explicitNulls = false
  }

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

  @Test
  fun omitsNullOptionalFieldsOnStockInAndParsesWsEnvelope() {
    val stockInStr = json.encodeToString(
      StockInRequestDto(
        supplierId = null,
        items = listOf(StockInLineDto(productId = "p1", quantity = 10.0, unitCost = 20.0, batchNumber = null, expiryDate = null)),
      ),
    )
    assertFalse(stockInStr.contains("batchNumber"))
    assertFalse(stockInStr.contains("expiryDate"))

    val wsRaw = """
      {"type":"cart_sync","cart":{"sessionId":"s1","items":[{"productId":"p1","name":"Wai Wai","quantity":2,"sellingPrice":25}],"subtotal":50,"total":50}}
    """.trimIndent()
    val wsEnv = json.decodeFromString<WsIncomingEnvelopeDto>(wsRaw)
    assertEquals("cart_sync", wsEnv.type)
    assertEquals(50.0, wsEnv.cart?.total ?: 0.0, 0.01)
  }

  @Test
  fun reencodesStaticEmvQrAndComputesWholesalePriceCorrectly() {
    val staticQr = "00020101021126220007FONEPAY010712345675204599953035245802NP5909PasalTest6009Kathmandu6304ABCD"
    val dynamicWithRemarks = EmvQrBuilder.buildDynamicQrPayload(
      storeName = "PasalTest",
      merchantCode = staticQr,
      autoFillRemarks = true,
      amountNpr = 450.5,
      reference = "INV-12",
    )
    assertTrue(dynamicWithRemarks.startsWith("000201010212"))
    assertTrue(dynamicWithRemarks.contains("26220007FONEPAY01071234567"))
    assertTrue(dynamicWithRemarks.contains("5406450.50"))
    assertTrue(dynamicWithRemarks.contains("62100506INV-12"))
    val expectedCrc = EmvQrBuilder.crc16Ccitt(dynamicWithRemarks.dropLast(4))
    assertEquals(expectedCrc, dynamicWithRemarks.takeLast(4))

    val dynamicBlankRemarks = EmvQrBuilder.buildDynamicQrPayload(
      storeName = "PasalTest",
      merchantCode = staticQr,
      autoFillRemarks = false,
      amountNpr = 100.0,
      reference = "INV-12",
    )
    assertFalse(dynamicBlankRemarks.contains("INV-12"))

    val cloth = ProductDto(id = "p2", sku = "CL-1", name = "Kurta Set", sellingPrice = "1200.00", wholesalePrice = "850.00")
    assertEquals(850.0, cloth.unitPriceFor("WHOLESALE"), 0.01)
    assertEquals(1200.0, cloth.unitPriceFor("RETAIL"), 0.01)
  }
}
