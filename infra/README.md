# Cloudflare + Render + Aiven Production Setup Guide

## 1. Aiven PostgreSQL (Database)
- Ensure service status shows **Running** (green) in Aiven Console (free services show the URI early before DNS finishes provisioning or when Powered Off).
- Copy the **Service URI** and append `&connection_limit=5` (Aiven Free Tier enforces a strict `20` total connections cap; capping Prisma to 5 + PubSub max 2 ensures zero connection exhaustion across overlapping Render deploys).
- Save `DATABASE_URL` inside:
  - **GitHub -> Settings -> Environments -> `production` -> Secret `DATABASE_URL`**
  - **Render -> `pasalos-api` -> Environment -> `DATABASE_URL`**

## 2. Render Backend (`pasalos-api`)
- Deploy from branch **`main`** (recommended production branch) using Blueprint `infra/render/render.yaml` or manual Web Service:
  - **Root Directory:** `backend`
  - **Build Command:** `npm ci && npx prisma generate && npm run build`
  - **Start Command:** `npx prisma db push --skip-generate && node dist/server.js`
  - **Health Check Path:** `/health`
- Set Environment Variables in Render:
  - `DATABASE_URL` = Aiven Postgres URI (`?sslmode=require&connection_limit=5`)
  - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` = random 32+ char hex strings
  - `CORS_ORIGIN` = `https://<your-worker-or-pages-domain>,http://localhost:3000`
  - `SUPERADMIN_EMAILS` = `dahalsandesh55@gmail.com`
  - `EMAIL_ENABLED` = `false`
- Optional post-deploy: add your Render `/health` URL to **GitHub Variables** (`RENDER_HEALTH_URL`) so `keep-alive.yml` pings it every 13 minutes cleanly.

## 3. Cloudflare Frontend (`Workers Builds: pasal-os` or Pages)
- Deploy from branch **`main`** (`Production branch = main`).
- In **Cloudflare Dashboard -> Workers & Pages -> `pasal-os` -> Settings -> Build**:
  - **Root directory:** `/` (uses root `wrangler.toml`)
  - **Build command:** `cd frontend && npm ci && BUILD_TARGET=cloudflare npm run build`
  - **Deploy command:** `npx wrangler deploy`
  - **Build Variable:** `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com/api/v1`
- If using **Cloudflare Pages** instead of Workers: set **Root directory** = `frontend`, **Build command** = `BUILD_TARGET=cloudflare npm run build`, **Output directory** = `out`.
