# PasalOS — Product Architecture, Business Logic & Roadmap

**Single Source of Truth** for product scope, implemented financial/inventory invariants, real-world Nepal retail comparison, and deferred Phase 2+ features. Future engineers and LLM coding assistants must consult this document before changing billing, stock, QR, or RBAC behavior.

---

## 1. Product Vision & Supported Shop Sectors

PasalOS is a barcode-first **Inventory, Stock, Khata & Quick-Billing ERP** designed for Nepalese small and medium shops with two seamless operating modes:
1. **Phone-Only POS (No PC Required):** Scan or pick unbarcoded goods, switch Retail/Wholesale pricing, present dynamic customer payment QR, record Cash/QR/Udharo sales, and print/WhatsApp bills directly from Android.
2. **Fast Web Scan Mode (Desktop Bridge):** Pair the phone camera over WebSocket with desktop Web POS (`frontend/`) so scans push live into the counter cart without buying a dedicated USB/Bluetooth scanner.

Supported store sectors (`StoreSector` in `backend/prisma/schema.prisma`):
- `PHARMACY` — FEFO expiry batch tracking, batch & expiry entry on Stock-In, expiry warnings.
- `GROCERY` — Kirana / mini-mart starter items, loose weighted or unbarcoded goods via catalog picker.
- `LIQUOR` — Bottled/pack inventory with barcoded billing.
- `CAFE` — Table tabs (`OPEN_TAB`) and quick-tap menu grid.
- `CLOTHING` — Apparel/footwear retail & wholesale (`wholesalePrice` + `variant` size/color/pack).
- `STATIONERY` — Books, notebooks, office supply packs (`wholesalePrice` + `variant` pack/size).
- `GENERAL` — Hardware, cosmetics, electronics, general stores.

---

## 2. Implemented System Architecture (`v1.2.0`)

- **`backend/` (Fastify + Prisma + PostgreSQL 16):**
  - Multi-tenant data isolation: every store query filters by authenticated `storeId` via `requireStoreRole`.
  - Live deployment: Render (`https://pasal-os.onrender.com`), kept warm via Cloudflare Worker cron (`*/10 * * * *`).
- **`frontend/` (Next.js 15 Static Export + Tailwind):**
  - Deployed to Cloudflare Workers (`wrangler.toml` builds static `out/` and serves edge assets).
  - Dual-screen WebSocket sync (`/pos` cashier <-> `/pos/display` customer-facing screen), Bikram Sambat (**BS + AD**) date conversion, 58mm/80mm `@media print` thermal bills, and barcode label printing.
- **`mobile/` (Kotlin Jetpack Compose + CameraX + ML Kit + ZXing):**
  - High-speed camera barcode engine (`AutoZoom`, `AutoFlash`, `ScanDeduplicator`, `ONE_D_AND_2D` mode for QR standee capture).
  - Native ZXing QR generator (`EmvQrBuilder.kt`), 80mm HTML thermal printing via Android `PrintManager` (`MobilePrintHelper.kt`), and WhatsApp bill sharing.

---

## 3. Core Business Logic & Invariants (Enforced in Code)

### 3.1 Server-Authoritative Pricing & Wholesale Tier
- **No client price spoofing:** At `POST /api/v1/sales/checkout/` (`sales.routes.ts` & `sales.service.ts`), the client submits `productId`, `quantity`, and `priceTier` (`"RETAIL"` | `"WHOLESALE"`).
- **Server resolution:** The backend loads each product inside the store transaction and computes:
  - `WHOLESALE`: uses `Product.wholesalePrice` if set (`> 0`), otherwise falls back safely to `Product.sellingPrice`.
  - `RETAIL`: uses `Product.sellingPrice`.
- **Immutable historical cost:** `unitCostSnapshot` records the weighted/latest unit cost on `SaleItem` at checkout time so future supplier price hikes never rewrite historical gross profit.

### 3.2 Stock Safety & Pharmacy FEFO (`fefo.helper.ts`)
- **Stock-In batches:** `STOCK_IN` creates `ProductBatch` records (with optional `batchNumber` and `expiryDate`) and writes an audit `StockMovement`.
- **FEFO deduction:** Sales deduct from the earliest non-expired batches inside PostgreSQL row transactions (`fefo.helper.ts`), blocking negative stock.
- **Unbarcoded linkage:** Mobile Stock-In lets operators scan any new factory barcode and either create a new item (with opening stock) OR link that barcode directly to an existing unbarcoded catalog product.

### 3.3 Dynamic EMVCo Payment QR (`qr-barcode.ts`, `EmvQrBuilder.kt`)
- **Authentic bank/wallet auto-fill:** Nepal's Fonepay / NepalPay standee QRs follow the EMVCo Merchant-Presented QR standard (`000201...` TLV tags).
- When a shop owner scans/pastes their real standee payload in QR Setup (`PATCH /store/settings/`), PasalOS:
  1. Parses the EMVCo TLV tree and **preserves Tags `26`–`51`** (merchant acquirer & account routing).
  2. Sets Tag `01` = `12` (Dynamic QR — one-time exact amount).
  3. Injects **Tag `54`** with exact checkout NPR total (`toFixed(2)`).
  4. Honors **`qrAutoFillRemarks`**: injects invoice reference in **Tag `62`** subtag `05` when enabled, or omits Tag `62` reference when disabled so customers write remarks manually.
  5. Recomputes **Tag `63` CRC-16/CCITT (0xFFFF / 0x1021)**.
- **Bank Details Fallback:** Stores can configure `bankName`, `bankAccountName`, `bankAccountNumber`, and `qrProviderLabel`. If no `000201...` payload is stored, checkout QRs show the structured bank account card with 1-click Copy alongside an EMVCo-encoded fallback QR.

### 3.4 Auth Session Stability Across Free-Tier Cold Starts
- Access JWT lifetime defaults to `12h` (`backend/src/config/env.ts` `JWT_ACCESS_EXPIRES_IN`), covering an entire shop shift without frequent refreshes; refresh JWT lasts `30d` (`auth.service.ts`).
- Mobile `PasalOsApiClient` serializes token refresh calls with a Kotlin `Mutex` and clears the saved `AuthStore` session **only** on explicit HTTP `401` / `403` from `/auth/refresh/`. Transient Render `502`/`503` wakeups or brief offline drops **never** log the shopkeeper out.

### 3.5 Tax Mode & Storage Discipline
- Non-VAT stores print `"Estimate / Internal Sales Memo — Not a VAT Tax Invoice"`. Enabling `vatEnabled` with `panNumber` calculates 13% VAT breakdowns.
- Product visuals use optional external CDN / Cloudflare R2 URLs (`imageUrl`) rather than mandatory server binary uploads to keep free-tier costs near zero.

---

## 4. Honest Real-World Product Comparison (Nepal Market)

| Capability | **PasalOS (`v1.2.0`)** | **Khatabook / OkCredit** | **Vyapar / Swastik** | **Loyverse POS** |
| :--- | :--- | :--- | :--- | :--- |
| **Built-in Phone Scanner + Web Sync** | Native CameraX ML Kit -> live WebSocket PC sync | No PC POS sync | External USB scanner needed | Camera scan (no PC WebSocket bridge) |
| **Offline BS/AD Nepali Dates** | Native offline conversion (`bs-date`) | Limited / AD default | Desktop accounting style | AD only |
| **Dynamic EMVCo Standee QR** | Real Tag 54/62/63 re-encode from shop standee | Static UPI/links | Static/gateway-dependent | Paid integration |
| **Retail + Wholesale Tier Toggle** | Built-in POS & Mobile rate switch | No inventory POS | Strong desktop wholesale | Variant pricing, less Nepal Khata focus |
| **Hardware Thermal ESC/POS** | Browser print + Android `PrintManager` (USB/RawBT) | Share PDF/WhatsApp only | Full desktop thermal | Direct Bluetooth ESC/POS SDK |
| **Offline-First Local DB Queue** | Requires network for API calls | Works offline (queue) | Desktop local DB | Works offline |

---

## 5. Deferred Roadmap (Phase 2+ — Not Implemented Yet)

To prevent hallucination or premature claims, the following items are **explicitly NOT implemented in `v1.2.0`**:
1. **Multi-Counter Drawer Lock & Fine-Grained Staff RBAC Matrix:** While `StoreMembership` supports roles (`OWNER`, `MANAGER`, `CASHIER`, `INVENTORY`, `ACCOUNTANT`) in schema/API routes, per-counter physical drawer locking, cashier discount-limit PIN prompts, and multi-staff shift handover workflows belong to Phase 2.
2. **Direct Raw Bluetooth ESC/POS Byte Driver (`bluetooth_esc_pos`):** Android currently prints cleanly via `PrintManager` (`WebView` -> RawBT / Wi-Fi / USB Print Service). Direct RFCOMM raw thermal socket printing without a print-service app is planned for Phase 2.
3. **Offline-First Android SQLite / Room Mutation Queue:** Idempotent offline invoice queuing (`clientMutationId`) for zero-connectivity rural areas.
4. **Apparel Matrix SKU Generator:** Bulk generation of child SKUs across a Size (`S/M/L/XL`) x Color grid in one click.
5. **Kitchen Display & Delivery Rider Tracking (`CAFE`):** Deferred intentionally so restaurant KDS complexity does not dilute core Retail/Wholesale/Pharmacy workflows.
6. **IRD CBMS Official VAT API Sync:** Legal certification adapter required before claiming certified tax-invoice submission to Nepal Inland Revenue Department.
