# Cloudflare + Render + Aiven Production Setup Guide

## 1. Aiven PostgreSQL (Database)
- Verify service status is **Running** (green) in Aiven Console (`pasal-os-dahalsandesh55-cbd3.d.aivencloud.com` must resolve cleanly).
- Append `&connection_limit=5` to your URI (`...sslmode=require&connection_limit=5`) to stay comfortably inside Aiven Free Tier's `20` total connection limit.

## 2. Render Backend Service (`Docker` OR `Node`)
Recommended branch: **`main`** (after merging `develop -> staging -> main`).

If using **Language: `Docker`** in Render Web Service setup (recommended—uses our tested `backend/Dockerfile`):

| Render Field | Exact Value | Notes |
|---|---|---|
| **Language** | `Docker` | Do not pick Python (backend is Node 22 + TypeScript) |
| **Branch** | `main` | Or `staging` for a separate staging backend |
| **Root Directory** | `backend` | Relative to repo root |
| **Docker Build Context Directory** | `.` | Relative to `backend/` (default `.`) |
| **Dockerfile Path** | `./Dockerfile` | Resolves to `backend/Dockerfile` |
| **Registry Credential** | *(Leave empty / None)* | Builds straight from GitHub repo |
| **Docker Command** | *(Leave blank)* | Uses Dockerfile `CMD`: runs `npx prisma db push --skip-generate && node dist/server.js` |
| **Pre-Deploy Command** | *(Leave blank on Free tier)* | Paid tiers can optionally move `npx prisma db push --skip-generate` here |
| **Health Check Path** | `/health` | Returns HTTP 200 JSON |
| **Auto-Deploy** | `On Commit` | Auto-deploys cleanly after PR merge |
| **Included Paths (Build Filter)** | `backend/**` | Avoids rebuilding API on frontend/mobile/docs changes |
| **Ignored Paths (Build Filter)** | `docs/**`, `**/*.md` | Skips doc-only commits |

**Render Environment Variables (`Key` -> `Value`):**
- `NODE_ENV` = `production`
- `PORT` = `10000`
- `DATABASE_URL` = `postgres://avnadmin:<PASSWORD>@pasal-os-dahalsandesh55-cbd3.d.aivencloud.com:24889/defaultdb?sslmode=require&connection_limit=5`
- `JWT_ACCESS_SECRET` = *(32+ random hex/characters)*
- `JWT_REFRESH_SECRET` = *(different 32+ random hex/characters)*
- `CORS_ORIGIN` = `https://<your-cloudflare-domain>,http://localhost:3000`
- `SUPERADMIN_EMAILS` = `dahalsandesh55@gmail.com`
- `EMAIL_ENABLED` = `false`
- `OPEN_FOOD_FACTS_TIMEOUT_MS` = `1200`

*(Alternative `Language: Node` uses `infra/render/render.yaml`: Root Directory `backend`, Build `npm ci && npx prisma generate && npm run build`, Start `npx prisma db push --skip-generate && node dist/server.js`.)*

## 3. Cloudflare Frontend (`Workers Builds: pasal-os`)
- **Production branch:** `main`
- **Root directory:** `/` (reads root `wrangler.toml`)
- **Build command:** `cd frontend && npm ci && BUILD_TARGET=cloudflare npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Build Environment Variable:** `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com/api/v1`

## 4. Keep-Alive Cron (Prevents 15-min Free Render Sleep)
- Add GitHub Repository Variable `RENDER_HEALTH_URL` = `https://<your-render-service>.onrender.com/health` (`Settings -> Secrets and variables -> Actions -> Variables`).
