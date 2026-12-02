# PasalOS

Multi-tenant, barcode-first **Inventory, Stock, Khata & Quick-Billing ERP** built for small businesses in Nepal (`Pharmacy`, `Grocery / Kirana`, `Liquor`, `Café / Hotel`, `Clothing Wholesale`, `Stationery`, and `General Retail`) by **Sandesh Dahal**.

Includes a unified **Node 22 + Fastify + Prisma + PostgreSQL 16** core API (`backend/`), a **Next.js 15 PWA & Desktop POS** (`frontend/`), and a native **Android Kotlin app** (`mobile/`) embedding a high-speed camera/ML Kit scanning engine, dynamic EMVCo payment QR, and Android print support.

> **Product Scope & Business Logic Reference:** See [`docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md`](docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md) for all implemented invariants (`FEFO`, server-authoritative `RETAIL`/`WHOLESALE`, Tag-54/62/63 EMVCo QR re-encoding) and the deferred Phase 2 roadmap.

---

## Architecture Overview

- **`backend/` (Single Source of Truth):** Fastify REST API + Swagger docs (`/api/docs/`), strict `storeId` multi-tenant isolation + RBAC (`OWNER`, `CASHIER`, `INVENTORY`), atomic stock checkouts & returns (`Void`), Pharmacy **FEFO** expiry batch deduction, Customer *Udharo* & Supplier *Sahuji Khata*, *Kharcha* Expenses, Day-Close cash shift balancing, and Redis-free real-time cart streaming over PostgreSQL `LISTEN/NOTIFY` -> SSE.
- **`frontend/` (Web POS & Mobile PWA):** Responsive dark/emerald workspace adapting automatically to `PHARMACY` (expiry/batch FEFO pills) and `CAFE` (table tabs & quick-tap menu grid), offline Bikram Sambat (**BS + AD**) calendar conversion (`1970–2099 BS`), 58mm/80mm `@media print` thermal estimate slips, CSV import/export, and live SSE mobile cart sync.
- **`mobile/` (PasalOS Android App):** Built-in `CameraX <=720p` Y-plane luminance/contrast engine, multi-frame barcode consensus (`2-of-2`/`3-of-3`), 1D quiet-zone crop guard, `AutoZoom` auto-reset, `AutoFlash` hysteresis, and JWT integration for **Mobile Checkout**, **Mobile Stock-In**, and **Stream to Active Web POS Cart**.

---

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed
```

- **Web POS / Admin:** `http://localhost:3000`
- **Backend API & Swagger Docs:** `http://localhost:4000/api/docs/`
- **Demo Accounts (`npm run seed`):**
  - Pharmacy (`PHARMACY`): `pharmacy@pasalos.np` / `Demo@1234`
  - Kirana / Mart (`GROCERY`): `kirana@pasalos.np` / `Demo@1234`
  - Café & Tables (`CAFE`): `cafe@pasalos.np` / `Demo@1234`

---

## Zero-Cost / Low-Budget Deployment Guide

1. **All-in-One Free/Low-Cost VPS (Oracle Cloud Always-Free ARM 2 OCPU / 12 GB RAM):**
   - Run `docker compose -f docker-compose.yml up -d --build` behind Nginx + Let's Encrypt HTTPS. Works offline on local LAN if internet fluctuates.
2. **Split Managed Free Tier:**
   - **Database:** Neon (`neon.tech`) or Supabase free PostgreSQL (`DATABASE_URL`).
   - **Backend:** Render / Fly.io free Node service pointing at `backend/`.
   - **Frontend:** Cloudflare Pages or Vercel pointing at `frontend/`.

---

## Engineering & Git Governance

- See [`AGENTS.md`](AGENTS.md), [`docs/ENGINEERING_STANDARDS.md`](docs/ENGINEERING_STANDARDS.md), [`docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md`](docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), and [`docs/BRANCH_PROTECTION.md`](docs/BRANCH_PROTECTION.md).
- Branch model: `feature/*` -> **`develop`** -> PR (**PR Review Checklist Gate** + CI) -> **`main`**.
