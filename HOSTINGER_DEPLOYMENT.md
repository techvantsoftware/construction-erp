# HOSTINGER_DEPLOYMENT_GUIDE.md

> **Target Hosting:** Hostinger Business Web Hosting (Node.js 22+ via hPanel + MySQL 8+)  
> **Architecture Constraint:** Zero mandatory Docker, Redis, or Kubernetes dependencies.

---

## 1. Hostinger Business Plan Compatibility & Constraints
- **Supported:** Node.js 22+ Web App Manager in hPanel, MySQL 8+ databases, SSL certificates, custom domains/subdomains, `.htaccess` SPA fallback, and disk-based persistent upload directories.
- **Constraints to Account For:**
  - Hostinger Business Web Hosting uses shared/managed Node.js processes with memory and concurrent connection limits (`DB_POOL_LIMIT=15` recommended).
  - Background jobs (DB backups, scheduled expiry checks) run via **hPanel Cron Jobs** calling `node` scripts or authenticated maintenance endpoints rather than persistent Redis/BullMQ workers.
  - **VPS Migration Path:** If concurrent site users or large-scale PDF/OCR workloads exceed shared plan CPU/RAM limits, the exact same `backend/` + `ecosystem.config.cjs` runs on a Hostinger KVM VPS under PM2 + Nginx with zero code changes.

---

## 2. Step-by-Step Deployment

### Step A: MySQL 8+ Database Setup
1. In **hPanel → Databases → Management**, create a MySQL 8+ database and user.
2. Upload `backend/` via Git or File Manager, configure `backend/.env` with Hostinger MySQL credentials, and run:
   ```bash
   cd backend
   npm install --omit=dev
   npm run db:setup
   ```
   *(This applies both `001_init_schema.sql` and `002_erp_expansion.sql` and seeds the 12 roles, 7 permissions, and demo tenant.)*

### Step B: Option 1 — Subdomain Split (Recommended)
1. **API (`api.yourdomain.com`):**
   - Open **hPanel → Websites / Node.js App** → Select **Node.js 22**, set Application Root to `construction-erp/backend`, Startup File to `src/server.js`.
   - Set environment variables (`SERVE_WEB=false`, `WEB_ORIGIN=https://erp.yourdomain.com`, `UPLOAD_DIR=/home/<user>/erp_uploads`).
   - Enable Free SSL (Let's Encrypt).
2. **Web Frontend (`erp.yourdomain.com`):**
   - Build locally: `cd web && VITE_API_URL=https://api.yourdomain.com/api/v1 npm run build`
   - Upload `web/dist/*` and `web/public/.htaccess` to `erp.yourdomain.com/public_html/`.

### Step C: Option 2 — Single-Domain Serving via Node.js
1. Build `web/` (`npm run build` → creates `web/dist`).
2. Set `SERVE_WEB=true` in `backend/.env`.
3. `backend/src/app.js` automatically serves `web/dist` and handles React Router SPA fallback (`* -> index.html`) for non-`/api` routes.

---

## 3. Health Check, Logs & Backups
- **Health Check:** `GET https://api.yourdomain.com/health` returns DB version and status.
- **Swagger Docs:** `GET https://api.yourdomain.com/api-docs`.
- **Backup Cron (hPanel → Advanced → Cron Jobs):**
  `0 */4 * * * mysqldump -u $DB_USER -p$DB_PASSWORD $DB_NAME | gzip > /home/<user>/backups/erp_$(date +\%F_\%H).sql.gz`
