# Secrets, Variables & Environments Separation Guide

PasalOS strictly isolates **Secrets**, **Public Variables**, and **Local/Staging/Production Environments** so zero credentials are ever checked into Git.

## 1. GitHub Environments & Secrets (Encrypted)
Configured under **GitHub Repository Settings -> Environments / Secrets and variables -> Actions**:

| Scope | Kind | Name | Purpose |
|---|---|---|---|
| Repo / `production` | Secret | `DATABASE_URL` | Managed Aiven PostgreSQL connection URI (`?sslmode=require`) |
| `production` | Secret | `JWT_ACCESS_SECRET` | Random 48-byte HS256 signing secret for access tokens |
| `production` | Secret | `JWT_REFRESH_SECRET` | Random 48-byte HS256 signing secret for refresh tokens |
| `production` | Secret | `RENDER_DEPLOY_HOOK_URL` | Optional webhook URL to trigger Render rebuilds after `main` merges |
| `production` | Secret | `CLOUDFLARE_API_TOKEN` | Optional API token if using GitHub Actions instead of Cloudflare native Git integration |
| `production` | Secret | `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account identifier |

## 2. GitHub Repository Variables (Non-Sensitive Config)
Configured under **Settings -> Secrets and variables -> Actions -> Variables**:

| Name | Default / Example | Used By |
|---|---|---|
| `RENDER_HEALTH_URL` | `https://<your-service>.onrender.com/health` | `keep-alive.yml` (pings every 13 mins to keep free Render awake) |
| `NEXT_PUBLIC_API_URL` | `https://<your-service>.onrender.com/api/v1` | `deploy-cloudflare.yml` static frontend build |
| `CLOUDFLARE_PROJECT_NAME` | `pasalos-web` | `deploy-cloudflare.yml` |
| `CORS_ORIGIN` | `https://<your-pages>.pages.dev,http://localhost:3000` | Production CORS whitelist reference |
| `SUPERADMIN_EMAILS` | `<your-admin-email>@example.com` | Identifies platform Superadmin without email onboarding |
| `EMAIL_ENABLED` | `false` | Deferred until SMTP / Resend integration is added |

## 3. Platform Superadmin & Deferred Email Design
- While `EMAIL_ENABLED=false`, `backend/src/lib/mailer.ts` safely defers outgoing messages.
- Platform Superadmins authenticate normally and control stores via `/api/v1/admin/*`:
  - `GET /api/v1/admin/overview/`
  - `GET /api/v1/admin/stores/` & `PATCH /api/v1/admin/stores/:id/`
  - `POST /api/v1/admin/stores/:id/members/` (direct user/role assignment)
  - `POST /api/v1/admin/users/:id/reset-password/` (direct password reset)
