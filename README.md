# Techvant Construction ERP — Web + Flutter Mobile + Centralized API

A production-oriented, multi-company, multi-project Construction ERP platform built from the Lovable prototype (`Techvant Infra Pvt. Ltd.`) with a single centralized **Node.js 22+ / Express.js** REST API and **MySQL 8+** database shared across the **React TypeScript Web Application** and **Flutter Mobile Application**.

## Monorepo Layout
```text
construction-erp/
├── backend/                     # Node.js 22+ Express REST API + MySQL 8+ migrations & seeds
├── web/                         # React 18 + TypeScript + Tailwind CSS + TanStack Query SPA
├── mobile/                      # Flutter + Dart Android/iOS app (Riverpod + SQLite offline sync + FCM)
├── PROTOTYPE_ANALYSIS.md
├── FEATURES_AND_MODULES.md
├── PROJECT_ARCHITECTURE.md
├── DATABASE_DESIGN.md
├── API_DOCUMENTATION.md
├── HOSTINGER_DEPLOYMENT.md
├── FLUTTER_BUILD_GUIDE.md
├── TESTING_DOCUMENTATION.md
├── DEVELOPMENT_STATUS.md
└── .env.example
```

## Documentation Index
- **[FEATURES_AND_MODULES.md](FEATURES_AND_MODULES.md)** — Complete feature inventory across all modules (`A`–`U`), Web routes, Mobile offline capabilities, and cross-module workflows.
- **[PROTOTYPE_ANALYSIS.md](PROTOTYPE_ANALYSIS.md)** — Detailed analysis of the Lovable prototype UI/UX.
- **[PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md)** — System architecture, monorepo layout, and security design.
- **[DATABASE_DESIGN.md](DATABASE_DESIGN.md)** — Normalized MySQL 8+ schema (`100` tables across `001_init_schema.sql` & `002_erp_expansion.sql`).
- **[API_DOCUMENTATION.md](API_DOCUMENTATION.md)** — Centralized `/api/v1` REST API endpoints and Swagger docs.
- **[HOSTINGER_DEPLOYMENT.md](HOSTINGER_DEPLOYMENT.md)** — Hostinger Business Web Hosting setup (Node.js 22+ & MySQL 8+).
- **[FLUTTER_BUILD_GUIDE.md](FLUTTER_BUILD_GUIDE.md)** — Android APK/AAB release build and permissions guide.
- **[TESTING_DOCUMENTATION.md](TESTING_DOCUMENTATION.md)** — Unit tests & end-to-end verification checklist.
- **[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)** — Module-by-module implementation status matrix.

## Quick Start (Local)
1. **Backend & MySQL 8+:**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run db:setup
   npm test
   npm run dev
   ```
   Swagger API docs: `http://localhost:5000/api-docs` | Health check: `http://localhost:5000/health`

2. **Web Application:**
   ```bash
   cd web
   cp .env.example .env
   npm install
   npm run dev
   ```
   Default Demo Admin: `admin@demo.com` / `demo123`  
   Platform Super Admin: `superadmin@techvant.com` / `demo123`

3. **Flutter Mobile Application:**
   ```bash
   cd mobile
   flutter pub get
   flutter run --dart-define=ERP_API_URL=http://10.0.2.2:5000/api/v1
   ```
