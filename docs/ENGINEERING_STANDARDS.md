# PasalOS Engineering & Code Standards

## 1. File Modularity & Size Discipline

- **Soft Target:** `<= 220 lines` per source file.
- **Hard Limit:** `300 lines` (enforced via ESLint `max-lines` skipping blank lines & comments in `backend/` and `frontend/`, and clean Kotlin extraction in `mobile/`).
- **Layering Pattern:**
  - `routes.ts`: HTTP schema validation (`Zod`), auth context extraction, HTTP status mapping. No raw SQL or business loops.
  - `service.ts`: Business rules, FEFO selection, cost calculations, audit movement generation, and transaction orchestration.
  - `repo / prisma`: Clean parameterized Prisma queries scoped by `storeId`.
  - `Frontend`: Thin App Router `page.tsx` composing single-purpose UI modules (`<PosCart />`, `<ThermalSlip />`, `<ShiftDayClosePanel />`).

## 2. Human-Readable Commenting Rules

- Add a short header docstring (`/** ... */`) on every exported module/service explaining **what boundary it owns**.
- Comment **why**, never restating obvious syntax:
  - Example: `// Snapshot unitCost at sale time so supplier cost hikes never skew historical margins`
  - Example: `// Deduct from earliest non-expired batch (FEFO) inside row lock to prevent negative stock`
  - Example: `// Clear ImageAnalysis callback when Hold-locked to eliminate idle YUV CPU wakeups`

## 3. Multi-Tenant & Financial Correctness

- **Tenant Scoping:** Every store entity query (`Product`, `ProductBatch`, `Sale`, `Customer`, `Supplier`, `Expense`, `CashRegisterShift`, `ScanSession`) MUST include `{ storeId }` from verified `request.tenant.storeId`.
- **RBAC Gates:**
  - `OWNER`: Full store configuration, user roles, cost prices, voiding, finance reports.
  - `CASHIER`: Billing, tabs, customer *Udharo* settlements, shift cash count, viewing selling prices (blocked from modifying product cost/stock audit logs).
  - `INVENTORY`: Product management, Stock-In batches, supplier ledger, CSV imports.
- **Monetary Precision:** Persist all amounts as `Decimal(12, 2)` in PostgreSQL and convert via exact integer paisa (`Math.round(val * 100)`) during TypeScript arithmetic so cumulative rounding drift cannot occur.

## 4. Mandatory Test Coverage for New Features

Any PR adding or modifying domain logic must include matching tests:
- `backend/`: Vitest tests against PostgreSQL transactions (`checkout`, `FEFO`, `void`, `khata`, `day-close`, `tenant isolation`).
- `frontend/`: Vitest tests for `bs-date` and billing math + `eslint` + `tsc --noEmit` + `next build`.
- `mobile/`: JVM unit tests (`BarcodeConsensusGate`, `YPlaneProcessor`, `AutoZoom`, `DTO parsing`) + `./gradlew assembleDebug`.
