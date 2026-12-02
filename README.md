# PasalOS (`v1.3.0` Complete Open-Source Edition)

Open-source, barcode-first **Self-Hostable Inventory, Stock, Khata & Quick-Billing ERP** for Nepalese retail shops, wholesalers, and pharmacies (`Kirana / Grocery`, `Pharmacy`, `Clothing Wholesale`, `Stationery`, `Liquor`, and `General Retail`) by **Sandesh Dahal**.

Includes a unified **Node 22 + Fastify + Prisma + PostgreSQL 16** API (`backend/`), a **Next.js 15 PWA & iPhone/Mac/Desktop Web POS** (`frontend/` with `@zxing/browser` camera scanning), and a battery-smart **Android Kotlin app** (`mobile/` with ML Kit scanner, offline ZXing dynamic payment QR, and Android print).

> **Scope & Business Logic:** See [`docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md`](docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md) for all implemented invariants (`FEFO`, Purchase Return, server-authoritative `RETAIL`/`WHOLESALE`, EMVCo dynamic QR, module flags). Note: Café self-order table QR + kitchen KOT workflows are cleanly separated into a future dedicated project.

---

## Key Highlights

- **Simple-First UI Abstraction:** Stores start in **Simple Mode** tailored by sector (`PHARMACY` enables FEFO batch & 30/90d expiry alerts; `CLOTHING`/`STATIONERY` enables Retail/Wholesale tiers & variants; `GROCERY` stays minimal) with Settings toggles to enable/hide modules anytime.
- **Cross-Platform Scanning (PC USB + iOS/Mac Web + Android Native):**
  - Counter PC / Mac with USB barcode gun -> instant keyboard wedge lookup.
  - **iPhone Safari / MacBook** -> tap `Cam` inside Web POS or Settings QR Setup (uses WebRTC `@zxing/browser` — zero App Store install).
  - **Android App (`pasalos-mobile-v1.3.0.apk`)** -> native ML Kit scanner, 15s idle camera sleep + lifecycle pause, on-demand WebSocket bridge (closed in standalone Phone POS), bill discount, dynamic Fonepay QR, and `PrintManager` / WhatsApp receipts.
- **Real Nepal Retail & Pharmacy Accounting:**
  - Customer *Udharo* + WhatsApp payment reminders, Supplier *Sahuji* payable & **Purchase Return**, *Kharcha* expenses, Day-Close cash shift reconciliation, Partial Item Returns & Atomic Void, and offline Bikram Sambat (**BS + AD**) dates.

---

## Self-Host on Your Own Shop PC or Free Cloud (`$0/mo` Lock-In Free)

Run PasalOS directly on any shop laptop/mini-PC over local Wi-Fi (keeps shopkeeper data 100% private with zero recurring server bills):

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed
```

- **Web POS (PC, Mac & iPhone Safari PWA):** `http://localhost:3000` (or `https://<shop-lan-domain>`)
- **Backend API & Swagger Docs:** `http://localhost:4000/api/docs/`
- **Demo Accounts (`npm run seed`):**
  - Pharmacy (`PHARMACY`): `pharmacy@pasalos.np` / `Demo@1234`
  - Kirana / Mart (`GROCERY`): `kirana@pasalos.np` / `Demo@1234`

---

## Engineering & Git Governance

- See [`AGENTS.md`](AGENTS.md), [`docs/ENGINEERING_STANDARDS.md`](docs/ENGINEERING_STANDARDS.md), [`docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md`](docs/PRODUCT_ROADMAP_AND_BUSINESS_LOGIC.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), and [`docs/BRANCH_PROTECTION.md`](docs/BRANCH_PROTECTION.md).
- Branch model: `feature/*` -> **`develop`** -> PR (`CI Suite` + `CodeQL` + 1-click PR Review Approval) -> **`main`**.
