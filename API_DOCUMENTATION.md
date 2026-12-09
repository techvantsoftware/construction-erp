# API_DOCUMENTATION.md

> **Base URL:** `/api/v1`  
> **Documentation UI:** `/api-docs` (Swagger / OpenAPI 3.0)  
> **Auth:** `Authorization: Bearer <access_token>` (15m TTL) + HTTP-only or secure-storage Refresh Token flow

---

## 1. Standard Request & Response Envelopes

### Success Response
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 25,
    "total": 140
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Retention amount is required for RA Bill submission",
    "details": [{ "field": "retention_amount", "issue": "Required" }]
  }
}
```

### Common Query Parameters (All Registers)
`?project_id=&site_id=&period=&status=&search=&from_date=&to_date=&sort_by=&sort_dir=asc|desc&page=1&limit=25`

---

## 2. Endpoint Catalog by Module

### 2.1 Authentication & Profile (`/auth`)
- `POST /auth/login` — Email/password login; returns `accessToken`, `refreshToken`, `user`, `permissions`.
- `POST /auth/refresh` — Rotate refresh token and issue new access token.
- `POST /auth/logout` — Revoke current refresh token.
- `GET /auth/me` — Current user, company, branch, and `12×5` RBAC permissions map.
- `POST /auth/2fa/verify` — Verify TOTP when required by Security Policy.

### 2.2 Global Search & Dashboard (`/dashboard`, `/search`)
- `GET /dashboard/summary` — All 12 KPIs, Management Attention exceptions, Pending Actions, Project Portfolio, Approval Trail (filtered by `project_id`, `site_id`, `period`).
- `GET /dashboard/charts` — Data series for the 7 dashboard charts.
- `GET /search?q=...` — Global `⌘K` search across Projects, POs, RA Bills, Materials, Tenders, Machinery.

### 2.3 Super Admin & Company Management (`/company`, `/superadmin`)
- `GET / POST / PUT /company/profile` — Company profile & settings.
- `GET / POST / PUT /company/branches` — Branch management.
- `GET / POST / PUT /company/financial-years` — Financial year management & active FY switching.
- `GET / POST /superadmin/companies` — Multi-company provisioning (Super Admin only).

### 2.4 Projects & Project 360 (`/projects`)
- `GET / POST /projects` — List & create projects (`VITA-001`, etc.).
- `GET / PUT /projects/:id` — Project details & status updates.
- `GET /projects/:id/360` — Unified Project 360° summary (Contract, RA Billed, Receivables, BG/LC Exposure, Purchase, Inventory, DPR, QC).
- `GET / POST / DELETE /projects/:id/team` — Project team assignment.
- `GET / POST /projects/:id/sites` — Project sites with lat/lng.

### 2.5 Project Planning (`/planning`)
- `GET / POST /projects/:id/wbs` — WBS hierarchy tree.
- `GET / POST / PUT /projects/:id/activities` — Activities & BOQ quantities.
- `POST /projects/:id/dependencies` — Activity dependencies (`FS/SS/FF/SF`).
- `GET / POST / PUT /projects/:id/milestones` — Milestone & risk register.
- `GET / POST /projects/:id/baselines` — Baseline snapshot & Planned vs Actual variance.
- `GET /projects/:id/gantt` & `/planning/resources` — Gantt dataset & resource utilization.

### 2.6 Daily Progress Report (`/dpr`)
- `GET / POST /dpr` — DPR register & creation (supports BOQ auto-calc, labour, machinery, materials, weather, GPS, photo document IDs).
- `GET / PUT /dpr/:id` — DPR detail & Cost Estimate vs Actual.
- `POST /dpr/:id/submit` & `POST /dpr/:id/approve` & `POST /dpr/:id/reject` — DPR approval workflow.
- `GET / POST / PUT /dpr/issues` — Site issues register & resolution.

### 2.7 Sales & Billing (`/sales`)
- `GET /sales/dashboard` — 8 KPIs, 4 charts, Project-wise RA Bill Summary, Aging Alerts.
- `GET / POST /sales/ra-bills` — RA Bills register & creation (`Save Draft` or `Submit`).
- `GET / PUT /sales/ra-bills/:id` — RA Bill detail, status update, linked documents/timelines.
- `POST /sales/ra-bills/:id/payments` — Record receipt against RA Bill (updates receivables atomically).
- `GET /sales/receivables` — Ageing buckets (`0-30`, `31-60`, `61-90`, `90+`) & invoice drill-down.
- `GET /sales/ra-bills/export?format=xlsx|pdf` — Export RA Bills.

### 2.8 Purchase & Vendors (`/purchase`, `/vendors`)
- `GET / POST /purchase/requisitions` — PR / Material Indent register & create.
- `GET / POST /purchase/rfq` — RFQ list & create from PR.
- `GET / POST /purchase/quotations` — Vendor quotations.
- `GET /purchase/comparison?rfq_id=...` — Multi-factor weighted comparative statement (`Price`, `Delivery`, `Quality`, `QAP-TPI`, `Past Perf`).
- `GET / POST / PUT /purchase/orders` — PO register, create, detail (`PO-1024`).
- `POST /purchase/orders/:id/approve` & `/reject` — Approval matrix execution.
- `GET / POST /purchase/qap` & `GET / POST /purchase/tpi` — QAP & TPI inspections.
- `GET / POST /purchase/grn` & `POST /purchase/grn/:id/confirm` — GRN create & atomic stock posting.
- `GET /purchase/supply-tracking` — Delayed vendor deliveries register.
- `GET / POST /purchase/invoices` & `/purchase/returns` & `/purchase/payments` — Payables & returns.
- `GET / POST / PUT /vendors` & `GET /vendors/:id/ledger` — Vendor master, GST, documents, outstanding.

### 2.9 Inventory & Store (`/inventory`)
- `GET /inventory/dashboard` — 8 KPIs, condition-wise summary.
- `GET / POST / PUT /inventory/items` — Material Master (`INV-1001`).
- `GET /inventory/items/:id` & `GET /inventory/items/qr/:qrCode` — Item 360° + QR resolution.
- `GET /inventory/locations` — Warehouse & Site Store stock summary.
- `GET / POST /inventory/transfers` & `POST /inventory/transfers/:id/approve` — Inter-site transfers.
- `GET / POST /inventory/issues` & `/inventory/returns` — Site material issue/return.
- `GET / POST /inventory/verifications` — Physical stock verification & adjustment.
- `GET /inventory/valuation` & `GET /inventory/ledger` — Valuation & immutable stock ledger.

### 2.10 Tendering (`/tendering`)
- `GET /tendering/dashboard` — 10 KPIs, charts, deadline alerts.
- `GET / POST / PUT /tendering/tenders` — Tender register & 17-field create/update.
- `GET / POST /tendering/tenders/:id/pre-bid` & `POST /tendering/pre-bid/:id/advance` — Pre-bid queries.
- `GET / POST /tendering/tenders/:id/evaluation` — Technical, Commercial, L1/L2 tracking.
- `GET /tendering/history` — Historical win/loss & competitor L1 analysis.

### 2.11 Machinery & Fleet (`/machinery`)
- `GET /machinery/dashboard` — Utilization & fuel KPIs.
- `GET / POST / PUT /machinery/assets` & `GET /machinery/assets/:id` — 28+ asset master & detail.
- `GET / POST /machinery/readings` — Daily hour/km readings.
- `GET / POST /machinery/fuel` — Fuel logs + automatic abnormal variance flagging.
- `GET / POST / PUT /machinery/maintenance` — Preventive/breakdown maintenance & reminders.
- `GET /machinery/utilization` — Machine-wise utilization & idle time analytics.

### 2.12 Finance & Banking (`/finance`)
- `GET /finance/dashboard` — 8 KPIs, expiry alerts, exposure charts.
- `GET / POST /finance/banks` — Bank accounts & limit utilization.
- `GET / POST / PUT /finance/bg` & `POST /finance/bg/:id/renew` — Bank Guarantees + lifecycle.
- `GET / POST / PUT /finance/lc` — Letters of Credit.
- `GET /finance/creditors` & `GET /finance/ageing` — Creditor ageing drill-down.
- `GET /finance/cash-flow` — Projected monthly receipts vs payments.
- `GET /finance/reports/export?report=...&format=xlsx|pdf` — All 8 finance reports.

### 2.13 Labour, QC, Subcontractors, MB, Work Orders, Expenses & HR
- `GET / POST / PUT /labour/employees` — Employee master.
- `GET / POST /labour/attendance` — Bulk daily attendance (`Present`, `Half Day`, `Absent`, `Overtime`).
- `GET /labour/reports` — 6 MIS reports + site-wise attendance summary.
- `GET / POST /qc/inspections`, `/qc/tests`, `/qc/ncr` — QC workflow, test reports, NCR tracking.
- `GET / POST /subcontractors`, `/subcontractors/allocations`, `/subcontractors/bills` — Subcontractor master, work allocation & billing.
- `GET / POST /mb` & `POST /mb/:id/decision` — Measurement Book (L×B×D computation) & approval.
- `GET / POST /work-orders` & `POST /work-orders/:id/decision` — Work Order management & approval.
- `GET / POST /expenses` & `POST /vouchers` — Project/Site expenses & payment/receipt vouchers.
- `GET /hr/overview`, `POST /hr/punch`, `POST /hr/leaves`, `POST /hr/leaves/:id/decision` — Departments, Punch In/Out, Leave workflow & Holidays.
- `POST /auth/change-password` — Authenticated password update.

### 2.14 Documents, Reports, Notifications, AI & Mobile Sync
- `POST /documents/upload` (multipart with MIME/extension validation) & `GET /documents` & `GET /documents/:id/download`
- `GET /reports/catalog` & `GET /reports/:reportKey/export?format=xlsx|pdf`
- `GET /notifications` & `PATCH /notifications/:id/read` & `POST /notifications/devices` (FCM registration)
- `POST /ai/chat` (ERP data-grounded assistant), `GET /ai/anomalies`
- `POST /mobile/sync` — Batch idempotent offline mutation processor (`dpr`, `purchase_requisition`, `machinery_reading`, `machinery_fuel`, `labour_attendance`, `expense`, `material_issue`)
- `GET /mobile/bootstrap` — Compressed master data payload for offline SQLite cache

### 2.15 Settings & Governance (`/settings`)
- `GET / POST / PUT /settings/users`
- `POST /settings/roles` & `GET / PUT /settings/roles/matrix` — Custom Role creation + `16×7` Permission Matrix (`view`, `create`, `edit`, `delete`, `approve`, `reject`, `export`)
- `POST /projects/:id/team` — Project-level user access assignment
- `GET / POST / PUT /settings/approval-matrix`
- `GET /settings/audit-trail`
- `GET /settings/governance` & `POST /settings/backups/run`
