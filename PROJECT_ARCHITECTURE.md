# PROJECT_ARCHITECTURE.md

> **System:** Centralized Construction ERP Platform (Web + Flutter Mobile + REST API + MySQL 8+)  
> **UI Baseline:** `Techvant Infra Pvt. Ltd.` Construction ERP Lovable Prototype  

---

## 1. High-Level Architecture

```
+-----------------------------------+        +-----------------------------------+
|       WEB APPLICATION             |        |     FLUTTER MOBILE APPLICATION    |
|  React 18 + TypeScript + Vite     |        |  Flutter / Dart (Android + iOS)   |
|  Tailwind CSS + TanStack Query    |        |  Riverpod + SQLite/Hive + FCM     |
+-----------------+-----------------+        +-----------------+-----------------+
                  |                                            |
                  | HTTPS / REST JSON + Multipart Upload       |
                  +---------------------+----------------------+
                                        |
                                        v
                     +-------------------------------------+
                     |     CENTRALIZED REST API            |
                     |  Node.js 22+ / Express.js           |
                     |  JWT (Access + Refresh) + RBAC      |
                     |  Approval Engine + Audit Logger     |
                     |  Swagger / OpenAPI 3.0 (/api-docs)  |
                     +------------------+------------------+
                                        |
                         +--------------+--------------+
                         |                             |
                         v                             v
         +-------------------------------+   +---------------------------+
         |     CENTRALIZED MYSQL 8+      |   |   FILE STORAGE & EXPORTS  |
         |  Relational Schema + Indexes  |   |  Uploads / Photos / Docs  |
         |  Migrations + Transactions    |   |  PDF / Excel Generators   |
         +-------------------------------+   +---------------------------+
```

**Core Invariants:**
- Single source of truth: Web and Mobile share the exact same REST API (`/api/v1/*`) and MySQL 8+ database.
- Every state-changing write executes inside a MySQL transaction, validates RBAC permissions (`12×5` matrix + Super Admin bypass), enforces value-based Approval Matrix rules where configured, and appends an immutable `audit_logs` record.

---

## 2. Monorepo Directory Structure

```text
construction-erp/
├── backend/                     # Node.js 22+ / Express.js Centralized REST API
│   ├── src/
│   │   ├── config/              # Env, DB pool, JWT, Swagger, upload storage
│   │   ├── middleware/          # Auth, RBAC, approval-check, validation, error handler, audit
│   │   ├── modules/             # Domain-driven modules matching all 19 ERP modules
│   │   │   ├── auth/
│   │   │   ├── superadmin/
│   │   │   ├── company/
│   │   │   ├── dashboard/
│   │   │   ├── projects/
│   │   │   ├── planning/
│   │   │   ├── dpr/
│   │   │   ├── sales/
│   │   │   ├── purchase/
│   │   │   ├── inventory/
│   │   │   ├── vendors/
│   │   │   ├── tendering/
│   │   │   ├── machinery/
│   │   │   ├── finance/
│   │   │   ├── labour/
│   │   │   ├── qc/
│   │   │   ├── subcontractors/
│   │   │   ├── documents/
│   │   │   ├── reports/
│   │   │   ├── notifications/
│   │   │   ├── ai/
│   │   │   ├── mobileSync/
│   │   │   └── settings/
│   │   ├── database/
│   │   │   ├── migrations/      # Numbered SQL/Knex/Prisma-style deterministic SQL migrations
│   │   │   └── seeds/           # Roles, permissions, UOMs, demo company/projects
│   │   ├── utils/               # PDF/Excel exporters, QR generator, pagination, logger
│   │   ├── app.js
│   │   └── server.js
│   └── package.json
├── web/                         # React + TypeScript + Tailwind + TanStack Query
│   ├── src/
│   │   ├── api/                 # Axios client with refresh-token queue & module hooks
│   │   ├── components/
│   │   │   ├── layout/          # Dark navy sidebar (#141D2B), topbar, context filter, Cmd+K
│   │   │   ├── ui/              # Design-system primitives matching prototype
│   │   │   └── shared/          # DataTable, FilterBar, KPICard, WorkflowTimeline, DocDropzone
│   │   ├── context/             # AuthContext, GlobalFilterContext (Project/Site/Period)
│   │   ├── features/            # 1:1 feature folders for all 19 sidebar modules + Super Admin
│   │   ├── routes/              # React Router routes + RBAC guards
│   │   └── main.tsx
│   └── package.json
├── mobile/                      # Flutter + Dart (Android & iOS-ready)
│   ├── lib/
│   │   ├── core/                # Theme, Dio API client, SecureStorage, SQLite DB, SyncEngine
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── home/            # Site Home (/m equivalent) + 9 Quick Actions
│   │   │   ├── projects/
│   │   │   ├── dpr/             # Offline DPR + BOQ auto-calc + Weather + Geotagged Photos
│   │   │   ├── purchase_request/# Offline Material Indent + Photo attachment
│   │   │   ├── grn/             # Material receipt + Photo + Challan
│   │   │   ├── machinery/       # Meter Readings + Fuel Log
│   │   │   ├── inventory/       # Stock Transfer + QR/Barcode Scan
│   │   │   ├── approvals/       # Mobile PO/PR/DPR approvals
│   │   │   ├── notifications/   # FCM push + alert inbox
│   │   │   └── ai_assistant/    # Voice/Text ERP assistant
│   │   └── main.dart
│   └── pubspec.yaml
├── docs/                        # Additional deployment / runbooks
├── PROTOTYPE_ANALYSIS.md
├── PROJECT_ARCHITECTURE.md
├── DATABASE_DESIGN.md
├── API_DOCUMENTATION.md
└── DEVELOPMENT_STATUS.md
```

---

## 3. Web Application Architecture (`web/`)

- **UI Fidelity:** Preserves the prototype's `#141D2B` sidebar, `#F8FAFC` canvas, `#FFFFFF` bordered cards, `#1D4ED8` primary actions, semantic badge palette, and tabular financial numerals (`₹ Cr`, `₹ L`).
- **Global Context Filters:** `Project` (`All` or specific project), `Site`, and `Period` (`Today`, `This Week`, `This Month`, `This Quarter`, `FY`) stored in `GlobalFilterContext` + URL query params and passed automatically into TanStack Query keys so dashboards, charts, and tables stay synchronized.
- **Command Palette (`⌘K`):** Federated search endpoint `/api/v1/search?q=...` searching projects, POs, RA bills, items, tenders, and machinery.
- **RBAC Enforcement:** Frontend hides/disables unauthorized menu links or action buttons using the user's permission map from `/api/v1/auth/me`, while the backend remains the authoritative enforcement layer.
- **Exports:** Server-generated or structured client exports for Excel (`.xlsx`) and PDF across RA Bills, Tenders, Inventory Valuation, Finance Reports, Labour MIS, and Project Planning.

---

## 4. Flutter Mobile Application Architecture (`mobile/`)

- **Architecture Pattern:** Feature-first Clean Architecture with **Riverpod** state management and **GoRouter** navigation mirroring the `/m/*` prototype UX (`Home`, `Projects`, `Tasks`, `Alerts`, plus 9 Quick Actions).
- **Offline-First Storage & Sync:**
  - **SQLite (`sqflite` / `drift`)** stores cached master data (`projects`, `sites`, `materials`, `wbs_activities`, `machinery_assets`, `vendors`) and an outbound `sync_queue` table.
  - Every offline mutation generates a deterministic UUID `client_mutation_id` (idempotency key), captures `latitude`, `longitude`, `captured_at`, and local photo file paths.
  - When connectivity returns (`connectivity_plus`), `SyncEngine` flushes `sync_queue` sequentially to `/api/v1/mobile/sync` and uploads queued media files via multipart upload.
- **Native Capabilities:**
  - **Secure Token Storage:** `flutter_secure_storage` for Access/Refresh JWTs and biometric/PIN lock state.
  - **Camera, Gallery & File Picker:** Mandatory photo proof & GPS coordinates for DPR, GRN, Purchase Requests, and Site Issues.
  - **QR/Barcode Scanner:** Scans asset tags (e.g., `AST-DI350-VITA`) to resolve `/api/v1/inventory/items/qr/:code` or `/api/v1/machinery/assets/qr/:code`.
  - **Push Notifications:** Firebase Cloud Messaging (`firebase_messaging`) registered to `/api/v1/notifications/devices` for approval requests, low stock, BG expiry, and abnormal fuel alerts.

---

## 5. Backend API & Security Architecture (`backend/`)

- **Authentication:**
  - `JWT Access Token` (short-lived, e.g., 15m) + `JWT Refresh Token` (long-lived, e.g., 7d, stored hashed in `refresh_tokens` with device metadata and revocation support).
  - Optional 2FA (TOTP) enforced for `Admin` and `Finance` roles per Security Policy settings.
- **Super Admin & Multi-Company / Multi-Branch Governance:**
  - `Super Admin` role manages companies, branches, financial years, system-wide integrations, security policies, and backup jobs.
  - `Company` and `Branch` scoping isolates operational records via `company_id` and `branch_id` foreign keys.
- **Approval Matrix Engine:**
  - Evaluates configured rules (`module`, `min_amount`, `max_amount`, `approver_role_id` / `level`) whenever a PO, PR, RA Bill, DPR, or BG action is submitted.
  - Creates ordered `approval_steps` and emits in-app + email + FCM push notifications.
- **Cross-Module Transactional Workflows:**
  - `GRN Confirm` → updates `po_items.received_qty`, inserts `stock_ledger` IN movement, updates `inventory_stock` balance, and triggers low-stock check.
  - `Material Transfer / Issue` → verifies sufficient `inventory_stock`, inserts `stock_ledger` OUT/IN movements atomically.
  - `DPR Submit/Approve` → updates `project_activities.actual_qty` & completion %, logs labour attendance & material consumption.
  - `RA Bill Payment` → updates `ra_bills.received_amount`, `balance_amount`, and `receivables_ledger`.
- **Observability & Error Handling:**
  - Request validation with `zod`; centralized Express error middleware returning uniform `{ success: false, error: { code, message, details } }`; OpenAPI/Swagger served at `/api-docs`.

---

## 6. Hostinger Production Deployment Architecture

- **Hosting Target:** Hostinger Business Web Hosting (Node.js 22+ app manager in hPanel + MySQL 8+ database).
- **Domain / Subdomain Topology:**
  - `erp.yourdomain.com` → Built static React SPA (`web/dist`) served via Hostinger public HTML / CDN with SPA fallback (`RewriteRule ^ /index.html [L]`).
  - `api.yourdomain.com` → Node.js 22+ Express API managed via Hostinger hPanel Node.js Selector (HTTPS enforced via Let's Encrypt SSL).
- **Environment & Storage:**
  - Production secrets configured via Hostinger environment variables (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FCM_SERVICE_ACCOUNT_JSON`, `UPLOAD_ROOT`).
  - Persistent uploads stored outside `dist/` so deployments never wipe site photos, QAP/TPI PDFs, or tender documents.
  - Automated MySQL dump + document backup script aligned with configured RPO (4h) and RTO (2h) targets.
