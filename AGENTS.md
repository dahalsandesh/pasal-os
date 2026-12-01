# PasalOS Agent & Engineering Charter

This repository hosts **PasalOS**, a multi-tenant inventory, billing, *Khata*, and barcode POS platform built for small businesses in Nepal (`backend/`, `frontend/`, `mobile/`, `infra/`).

## Non-Negotiable Architectural Rules

1. **Web + Backend Is Single Source of Truth:**
   - All product stocks, FEFO expiry batches, invoices, *Udharo*/*Sahuji* balances, and user roles are owned by `backend/` (`PostgreSQL 16` + `Prisma` + `Fastify`).
   - `mobile/` authenticates directly with JWT (`/api/v1/auth/login/`), never via external unauthenticated webhooks or legacy QR pairing hacks.
2. **Strict Multi-Tenant Isolation & RBAC:**
   - Every tenant-scoped database read/write MUST filter explicitly by verified `storeId` resolved from `StoreMembership`.
   - Never trust client-supplied `storeId`, `unitCost`, `unitPrice`, or `totalAmount` during checkout — recompute prices/totals and snapshot costs server-side inside atomic transactions.
3. **ACID Money & Stock Safety:**
   - Perform checkout, FEFO batch deductions, `void` reversals, and credit ledger updates exclusively inside `prisma.$transaction(...)` with row locks (`SELECT ... FOR UPDATE`).
   - Never use floating-point arithmetic (`Number` float ops) on money or stock math when `Prisma.Decimal` / integer paisa conversion guarantees exact precision.
4. **File Modularity & Code Readability:**
   - Target `<= 220 lines` per source file (**hard ceiling 300 lines** enforced by ESLint `max-lines` in `backend/` and `frontend/`). Split large modules into `routes -> service -> repository/query` or `page -> feature components -> UI primitives`.
   - Keep concise module header comments explaining boundaries and **"why" comments** on subtle invariants (FEFO ordering, cost snapshots, multi-frame consensus, camera power lifecycle).
5. **Verification & Branch Discipline:**
   - Never merge directly to `staging` or `main`; open PRs from `develop` / `feature/*` with every PR review checkbox ticked and CI checks green (`pr-checklist-gate.yml` + `ci.yml`).
   - Run all relevant lint, typecheck, unit/integration tests, and production builds after edits before pushing.
