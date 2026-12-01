# Cloudflare Pages + Render + Aiven Separation Guide

1. **Database (`Aiven PostgreSQL`):**
   - Set `DATABASE_URL` in Render Environment Variables and GitHub Actions Secrets (`production` / repo).
   - App automatically adapts `?sslmode=require` TLS cleanly in Node `pg` (`backend/src/lib/pg-ssl.ts`).

2. **Backend (`Render Web Service`):**
   - Import `infra/render/render.yaml` or configure Root Directory `backend`:
     - Build Command: `npm ci && npx prisma generate && npm run build`
     - Start Command: `npx prisma db push --skip-generate && node dist/server.js`
     - Health Check Path: `/health`
   - Keep-Alive Cron: `.github/workflows/keep-alive.yml` pings `vars.RENDER_HEALTH_URL` every **13 minutes** (inside Render's 15-minute free-tier idle timeout).

3. **Frontend (`Cloudflare Pages`):**
   - Root Directory: `frontend`
   - Build Command: `BUILD_TARGET=cloudflare npm run build`
   - Output Directory: `out`
   - Env Var: `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/api/v1`

4. **Superadmin & Deferred Email:**
   - Set `SUPERADMIN_EMAILS=dahalsandesh55@gmail.com` in Render env & GitHub Variables.
   - `EMAIL_ENABLED=false` stays off while Superadmin handles direct member assignment (`/api/v1/admin/stores/:id/members/`) and password resets (`/api/v1/admin/users/:id/reset-password/`).
