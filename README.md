# Techvant Construction ERP — Web + Flutter Mobile + Centralized API

A production-oriented, multi-company, multi-project Construction ERP platform built from the Lovable prototype (`Techvant Infra Pvt. Ltd.`) with a single centralized **Node.js 22+ / Express.js** REST API and **MySQL 8+** database shared across the **React TypeScript Web Application** and **Flutter Mobile Application**.

## Monorepo Layout
```text
construction-erp/
├── backend/                     # Node.js 22+ Express REST API + MySQL 8+ migrations & seeds
├── web/                         # React 18 + TypeScript + Tailwind CSS + TanStack Query SPA
├── mobile/                      # Flutter + Dart Android/iOS app (Riverpod + SQLite offline sync + FCM)
├── PROTOTYPE_ANALYSIS.md
├── PROJECT_ARCHITECTURE.md
├── DATABASE_DESIGN.md
├── API_DOCUMENTATION.md
├── HOSTINGER_DEPLOYMENT_GUIDE.md
├── FLUTTER_BUILD_GUIDE.md
├── TESTING_DOCUMENTATION.md
├── DEVELOPMENT_STATUS.md
└── .env.example
```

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
