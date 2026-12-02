package com.pasalos.app.model

import kotlinx.serialization.Serializable

/**
 * Primary operator workflows available once signed in to a PasalOS store.
 */
enum class MobileWorkflowMode(val label: String) {
  CHECKOUT("Checkout"),
  STOCK_IN("Stock-In"),
  WEB_BRIDGE("Web POS"),
  KHATA("Khata & Today"),
}

/**
 * Switches between full mobile-only shop operation and streamlined desktop scanner mode.
 */
enum class MobileAppProfile(val label: String) {
  ALL_IN_ONE("Phone POS"),
  FAST_WEB_SCAN("Web Scan Mode"),
}

@Serializable
data class UserDto(
  val id: String,
  val email: String,
  val name: String,
  val phone: String = "",
)

@Serializable
data class StoreSummaryDto(
  val storeId: String,
  val storeName: String,
  val sector: String,
  val role: String,
  val currency: String = "NPR",
  val useBsDates: Boolean = true,
  val panNumber: String = "",
  val vatEnabled: Boolean = false,
  val taxDisclaimer: String = "",
  val qrMerchantCode: String = "",
  val qrProviderLabel: String = "Fonepay / NepalQR",
  val bankName: String = "",
  val bankAccountName: String = "",
  val bankAccountNumber: String = "",
  val qrAutoFillRemarks: Boolean = true,
  val simpleMode: Boolean = true,
  val enableWholesale: Boolean = false,
  val enableBatchExpiry: Boolean = false,
  val enableStaffRoles: Boolean = false,
  val receiptFooter: String = "",
)

@Serializable
data class StoreSettingsPatchDto(
  val qrProviderLabel: String? = null,
  val qrMerchantCode: String? = null,
  val bankName: String? = null,
  val bankAccountName: String? = null,
  val bankAccountNumber: String? = null,
  val qrAutoFillRemarks: Boolean? = null,
)

@Serializable
data class StoreSettingsEnvelopeDto(
  val store: StoreRawDto,
)

@Serializable
data class StoreRawDto(
  val id: String,
  val name: String,
  val sector: String,
  val panNumber: String = "",
  val vatEnabled: Boolean = false,
  val qrMerchantCode: String = "",
  val qrProviderLabel: String = "Fonepay / NepalQR",
  val bankName: String = "",
  val bankAccountName: String = "",
  val bankAccountNumber: String = "",
  val qrAutoFillRemarks: Boolean = true,
  val simpleMode: Boolean = true,
  val enableWholesale: Boolean = false,
  val enableBatchExpiry: Boolean = false,
  val enableStaffRoles: Boolean = false,
  val receiptFooter: String = "",
)

@Serializable
data class AuthSessionDto(
  val accessToken: String,
  val refreshToken: String,
  val user: UserDto,
  val stores: List<StoreSummaryDto> = emptyList(),
)

@Serializable
data class LoginRequestDto(
  val email: String,
  val password: String,
)

@Serializable
data class RefreshRequestDto(
  val refreshToken: String,
)

@Serializable
data class ProductDto(
  val id: String,
  val sku: String,
  val barcode: String? = null,
  val name: String,
  val category: String = "",
  val sellingPrice: String,
  val wholesalePrice: String? = null,
  val costPrice: String? = null,
  val mrp: String? = null,
  val baseUnit: String = "pcs",
  val packSize: Int = 1,
  val variant: String = "",
  val totalStock: String = "0",
  val genericComposition: String = "",
  val nearestExpiryDate: String? = null,
  val hasExpiredStock: Boolean = false,
)

@Serializable
data class ProductListResponseDto(
  val items: List<ProductDto> = emptyList(),
)

@Serializable
data class GlobalSuggestionDto(
  val name: String = "",
  val brand: String = "",
  val category: String = "",
  val baseUnit: String = "pcs",
)

@Serializable
data class BarcodeLookupDto(
  val barcode: String,
  val foundInStore: Boolean,
  val source: String,
  val gs1OriginCountry: String = "",
  val product: ProductDto? = null,
  val globalSuggestion: GlobalSuggestionDto? = null,
)

@Serializable
data class CustomerDto(
  val id: String,
  val name: String,
  val phone: String = "",
  val creditBalance: String = "0.00",
  val whatsappReminderUrl: String = "",
)

@Serializable
data class CustomerListResponseDto(
  val customers: List<CustomerDto> = emptyList(),
)

@Serializable
data class SupplierDto(
  val id: String,
  val name: String,
  val phone: String = "",
  val payableBalance: String = "0.00",
)

@Serializable
data class SupplierListResponseDto(
  val suppliers: List<SupplierDto> = emptyList(),
)

@Serializable
data class SettleUdharoRequestDto(
  val amount: Double,
  val paymentMethod: String = "CASH",
)

@Serializable
data class CustomerCreateRequestDto(
  val name: String,
  val phone: String = "",
)

@Serializable
data class ScanSessionDto(
  val id: String,
  val label: String,
  val active: Boolean = true,
)

@Serializable
data class ScanSessionListResponseDto(
  val sessions: List<ScanSessionDto> = emptyList(),
)

@Serializable
data class PushScanRequestDto(
  val sessionId: String,
  val barcode: String,
  val format: String = "BARCODE",
)

@Serializable
data class PushScanResponseDto(
  val lookup: BarcodeLookupDto,
)

@Serializable
data class CheckoutLineDto(
  val productId: String,
  val quantity: Double,
)

@Serializable
data class CheckoutRequestDto(
  val items: List<CheckoutLineDto>,
  val paymentMethod: String,
  val discount: Double = 0.0,
  val customerId: String? = null,
  val priceTier: String = "RETAIL",
  val source: String = "PASALOS_MOBILE",
)

@Serializable
data class SaleResponseDto(
  val id: String,
  val invoiceNumber: Int,
  val totalAmount: String,
  val paymentMethod: String,
)

@Serializable
data class StockInLineDto(
  val productId: String,
  val quantity: Double,
  val unitCost: Double,
  val batchNumber: String? = null,
  val expiryDate: String? = null,
)

@Serializable
data class StockInRequestDto(
  val supplierId: String? = null,
  val paidAmount: Double = 0.0,
  val paymentMethod: String = "CREDIT_UDHARO",
  val items: List<StockInLineDto>,
)

@Serializable
data class QuickProductCreateDto(
  val sku: String? = null,
  val barcode: String? = null,
  val name: String,
  val category: String = "General",
  val costPrice: Double = 0.0,
  val sellingPrice: Double,
  val wholesalePrice: Double? = null,
  val baseUnit: String = "pcs",
  val packSize: Int = 1,
  val variant: String = "",
  val totalStock: Double = 0.0,
)

@Serializable
data class PatchProductDto(
  val barcode: String? = null,
  val sellingPrice: Double? = null,
  val totalStock: Double? = null,
)

@Serializable
data class StarterSeedResponseDto(
  val created: Int = 0,
  val skipped: Int = 0,
)

@Serializable
data class DashboardMetricsDto(
  val todaySalesCount: Int = 0,
  val todayRevenue: String = "0.00",
  val todayCash: String = "0.00",
  val todayDigital: String = "0.00",
  val totalCustomerUdharo: String = "0.00",
  val lowStockCount: Int = 0,
  val expiringSoonCount: Int = 0,
  val expiring90Count: Int = 0,
  val expiredBatchCount: Int = 0,
)

@Serializable
data class LiveCartItemSnapshotDto(
  val productId: String,
  val name: String,
  val quantity: Double,
  val sellingPrice: Double,
  val baseUnit: String = "pcs",
)

@Serializable
data class LiveCartSnapshotDto(
  val sessionId: String,
  val items: List<LiveCartItemSnapshotDto> = emptyList(),
  val subtotal: Double = 0.0,
  val total: Double = 0.0,
  val lastInvoiceNumber: Int? = null,
)

@Serializable
data class WsIncomingEnvelopeDto(
  val type: String,
  val cartState: LiveCartSnapshotDto? = null,
  val cart: LiveCartSnapshotDto? = null,
  val resolvedName: String? = null,
  val barcode: String? = null,
)

data class MobileCartItem(
  val product: ProductDto,
  val quantity: Int = 1,
)

data class MobileCompletedReceipt(
  val invoiceNumber: Int,
  val paymentMethod: String,
  val totalAmount: String,
  val priceTier: String,
  val lines: List<MobileCartItem>,
  val store: StoreSummaryDto,
)

/**
 * Resolves the authoritative unit price for either Retail or Wholesale tier, falling back
 * to Retail when wholesale pricing is unset for a given product.
 */
fun ProductDto.unitPriceFor(priceTier: String): Double =
  (if (priceTier == "WHOLESALE") wholesalePrice?.toDoubleOrNull() else null)
    ?: sellingPrice.toDoubleOrNull()
    ?: 0.0

fun MobileCompletedReceipt.formatShareText(): String = buildString {
  appendLine("*${store.storeName}* (Estimate #${invoiceNumber})")
  if (priceTier == "WHOLESALE") appendLine("Price Tier: WHOLESALE")
  lines.forEach { l ->
    val unit = l.product.unitPriceFor(priceTier)
    appendLine("- ${l.product.name} x${l.quantity} @ ${"%.0f".format(unit)} = NPR ${"%.0f".format(unit * l.quantity)}")
  }
  appendLine("*Total: NPR $totalAmount* ($paymentMethod)")
  if (store.receiptFooter.isNotBlank()) appendLine(store.receiptFooter)
}
