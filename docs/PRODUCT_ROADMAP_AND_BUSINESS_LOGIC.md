# PasalOS — Product Architecture, Business Logic & Frozen Scope (`v1.3.0`)

**Single Source of Truth** documenting implemented invariants, UI module boundaries, and deferred scope for **PasalOS** (Retail, Wholesale & Pharmacy ERP).

> **Architectural Boundary Decision (`v1.3.0`):** Restaurant/Café self-order Table QR and Kitchen Order Ticket (`KOT`) workflows are intentionally **out of scope** for PasalOS and belong in a separate dedicated project so this repository stays razor-sharp for SKU-based shops, wholesalers, and pharmacies.

---

## 1. Supported Shop Sectors & Progressive Feature Flags

PasalOS stores (`Store` in `backend/prisma/schema.prisma`) auto-configure clean UI defaults on registration (`auth.service.ts`) and expose toggles under **Store Settings -> Interface Simplicity & Shop Modules**:

- `simpleMode` (default `true`): hides Stock Ledger audit modals, CSV import, staff team panels, and storage diagnostics for everyday Kirana/Shop owners until toggled off.
- `enableWholesale` (`true` by default for `CLOTHING` & `STATIONERY`): enables `WHOLESALE` vs `RETAIL` price switching in Web/Mobile POS and `variant` (size/color/pack) fields.
- `enableBatchExpiry` (`true` by default for `PHARMACY`): enables FEFO expiry batch tracking, `genericComposition`, 30/90-day expiry alerts (`/reports/dashboard/`), and batch selection on Purchase Returns.
- `enableStaffRoles` (`false` by default): reveals team membership creation (`OWNER`, `MANAGER`, `CASHIER`, `INVENTORY`, `ACCOUNTANT`) in Store Settings.
- Legacy `"CAFE"` enum value remains accepted in PostgreSQL/Zod for backward database compatibility while hidden from onboarding and active UI flows.

---

## 2. Core Business Logic & Invariants (Enforced in Code)

### 2.1 Server-Authoritative Checkout, Discounts & Margins (`sales.service.ts`)
- Client sends `items` (`productId`, `quantity`), `priceTier` (`RETAIL` | `WHOLESALE`), and optional `discount`.
- Server locks `Store.nextInvoiceSeq` and sorts `productId` locks deterministically, checks `0 <= discount <= subtotal`, resolves `wholesalePrice ?? sellingPrice` when `priceTier === "WHOLESALE"`, snapshots `unitCost` onto `SaleItem`, and posts payments/Udharo atomically.

### 2.2 Pharmacy FEFO, Partial Returns, Damage Write-Offs & Purchase Returns
- **FEFO Sales (`fefo.helper.ts`):** Deducts earliest non-expired `ProductBatch` balances and skips expired batches.
- **Customer Returns (`return.service.ts`, `void.service.ts`):** Supports full atomic void and per-line partial returns restoring stock and reversing customer credit balance (`CREDIT_UDHARO`).
- **Damage / Expiry Write-Off (`inventory-adjust.service.ts`):** Atomically deducts `EXPIRED`, `DAMAGED`, `COLD_CHAIN`, or `AUDIT` stock with `ADJUSTMENT` movements.
- **Supplier Purchase Return (`purchase-return.service.ts`, `POST /api/v1/inventory/purchase-return/`):** Atomically deducts product + batch stock, writes a `PURCHASE_RETURN` `StockMovement`, and lowers `Supplier.payableBalance` cleanly for expired medicines or defective wholesale lots.

### 2.3 Cross-Platform Scanning, Photos & Dynamic EMVCo QR
- **iOS / Mac / Browser PWA (`WebCameraScannerModal.tsx`, `FloatingQuickActions.tsx`):** Uses `@zxing/browser` WebRTC (`facingMode: "environment"`) with continuous **Multi-Scan** mode on `/pos`, thumb-reachable floating quick-scan docks on `/pos` and `/inventory`, and smart barcode routing on `/inventory` (existing SKU → Stock-In modal; unknown barcode → Create/Link modal).
- **Direct Product Photo Capture (`ImagePickerField.tsx`):** Compresses phone camera shots or gallery photos in-browser via HTML5 `<canvas>` (`<= 200px`, ~4–12 KB WebP/JPEG data URI) and accepts safe raster `data:image/*;base64` or `http(s)://` URLs cleanly without manual URL hunting.
- **Single-Scroll Modals & Isolated Thermal Printing (`ModalFrame.tsx`, `globals.css`):** Unified bounded `90dvh` modals eliminate nested double-scrollbars, while `@media print` `.print-target` isolation prints 58mm/80mm receipts and sticker sheets cleanly without background page overlap.
- **Android Power & Socket Discipline (`MainViewModel.kt`, `MainActivity.kt`):**
  - `OkHttp WebSocket` connects **only** when `appProfile == FAST_WEB_SCAN` or `workflowMode == WEB_BRIDGE`, and closes immediately with `code = 1000` (no 4s reconnect loop) when switching back to standalone `Phone POS` tabs or backgrounding (`onStop`), refreshing context & JWT cleanly on `onStart`.
  - Camera hardware unbinds immediately on `onStop` and enters idle standby after `15_000ms` without barcode activity, plus manual `Cam On / Cam Off` header toggle.
- **EMVCo Dynamic QR (`qr-barcode.ts`, `EmvQrBuilder.kt`):** Re-encodes authentic `000201...` Fonepay/NepalPay payloads preserving Tags `26–51`, setting Tag `01=12`, injecting Tag `54` amount, optionally including Tag `62` remarks per `qrAutoFillRemarks`, and recomputing Tag `63` CRC-16/CCITT.

### 2.4 Auth Stability
- Access JWT defaults to `12h` (`backend/src/config/env.ts`); both mobile `PasalOsApiClient` and web `api-client.ts` clear sessions **only** on HTTP `401`/`403` from `/auth/refresh/` (never on transient `502`/`503` wakeups).

---

## 3. Verified Operational Flows
1. **Web-Only (Desktop, Mac, iPhone Safari, Android Chrome):** POS billing via continuous camera multi-scan, click grid, or USB scanner; Inventory scan-to-restock/create; in-browser photo capture; Party Ledger (Receivable/Payable); Day Shift close; WhatsApp + isolated 58mm/80mm print receipts.
2. **Android App-Only:** Standalone Phone POS (CameraX + ML Kit barcode scan, Cash/Dynamic EMVCo QR/Credit checkout, Catalog picker, Stock-In with batches, Accounts Receivable collection, and Android `PrintManager` / share receipts).
3. **Combined Web + Phone Bridge:** Phone pairs to Web POS over WebSocket (`scan_push`, `cart_sync`, `remote_action`) and streams scanned barcodes + remote checkout/QR commands directly to desktop browser + `/pos/display`.
4. **Hardware USB Scanner & Printer:** Global keyboard-wedge listener (`usePosKeyboard.ts`) on `/pos` and `/inventory` accepts fast HID scanner bursts without focusing input fields; CSS `@media print` `.print-target` outputs clean 58mm/80mm thermal bills and Code-128B/QR label sheets.

---

## 4. Honest Real-World Comparison & Deferred Scope

- **Best fit today:** Self-hosted shop laptop/PC or small friend-group cloud workspace running **Kirana, General Retail, Stationery, Clothing Wholesale, or Pharmacy** across Desktop + USB Scanner, iPhone Safari PWA, and Android Phone POS.
- **Deferred (Not Implemented in `v1.3.0`):**
  1. Direct raw Bluetooth SPP / USB ESC-POS thermal driver (Android prints via `PrintManager` -> RawBT / Wi-Fi / PDF; Desktop prints via `@media print`).
  2. Offline-first Android Room/SQLite checkout queue with background conflict sync.
  3. Apparel Size x Color matrix auto-generator.
  4. IRD CBMS VAT API certification adapter.
  5. Dedicated Café Table QR + Kitchen KOT system (tracked separately outside PasalOS).
