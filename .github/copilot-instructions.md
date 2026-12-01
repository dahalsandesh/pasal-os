# Copilot Repository Instructions for PasalOS

When reviewing or writing code in this monorepo, enforce these standards strictly:

1. **Multi-Tenant & Role Security (`backend/`):**
   - Every tenant query MUST filter explicitly by `storeId` resolved from `request.tenant` (`requireStoreRole`).
   - Hide `costPrice` and net profit fields from `CASHIER` role responses.
   - Financial arithmetic MUST use Prisma `Decimal` helpers (`src/lib/decimal.ts`) — never binary IEEE-754 floats for currency.
   - Never log or commit `.env`, `DATABASE_URL`, JWT secrets, or keystore passwords.

2. **File Modularity (`backend/` & `frontend/`):**
   - Every `.ts` / `.tsx` file MUST stay at or below 280 non-blank/non-comment lines (`max-lines: 280` ESLint rule).
   - Keep UI conditional cleanly by `StoreSector`: render Cafe table tabs only for `CAFE` and Pharmacy batch/expiry UI only for `PHARMACY`.

3. **Native Android Scanner (`mobile/`):**
   - Package is `com.pasalos.app`. Do NOT reintroduce external `LumaScan` Intent/webhook/deep-link bridges; communicate natively with `/api/v1/` via Bearer JWT + `X-Store-ID`.
   - Preserve Y-plane luminance fast-path, `BarcodeConsensusGate`, and `AutoZoomController` hysteresis bounds.
