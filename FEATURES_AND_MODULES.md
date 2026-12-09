# FEATURES_AND_MODULES.md

> **Platform:** Techvant Construction ERP (Web + Flutter Mobile + Centralized Node.js API + MySQL 8+)  
> **UI Baseline:** Lovable Prototype (`Techvant Infra Pvt. Ltd.`)  
> **Tenancy & Access:** Multi-Company SaaS-ready + Project-Scoped Isolation + 12 Roles × 7 Actions RBAC

---

## 1. Platform Capabilities & End-to-End Workflows

| Workflow | Trigger | Transactional Side Effects | Platforms |
| :--- | :--- | :--- | :--- |
| **GRN → Inventory** | Confirm GRN (`/purchase/grn/:id/confirm`) | Atomically increments `inventory_stock`, appends `IN_GRN` row in `stock_ledger`, updates `purchase_orders.status` | Web + Mobile |
| **Stock Transfer** | Create Transfer (`/inventory/transfers`) | Row-locked (`FOR UPDATE`) deduction from source store + addition at destination store + paired `OUT_TRANSFER`/`IN_TRANSFER` ledger entries | Web + Mobile |
| **RA Bill → Receivables** | Post Payment (`/sales/ra-bills/:id/payments`) | Records `ra_bill_payments`, decrements `balance_amount`, transitions status (`partially_paid` → `paid`) | Web |
| **PO Approval Matrix** | Create PO (`/purchase/orders`) | Evaluates `approval_rules` by amount threshold, spawns ordered `approval_steps`, updates PO on final approve/reject | Web + Mobile |
| **DPR Progress** | Submit DPR (`/dpr` or offline sync) | Auto-computes `total_qty = prev_qty + today_qty` and `balance_qty = boq_qty - total_qty`, logs GPS & site photos | Web + Mobile |
| **AI Fuel Anomaly** | Log Fuel (`/machinery/fuel`) | Computes `L/hr`; if `> 15%` above `standard_avg_per_hr`, flags `is_anomaly = 1` and creates `ai_anomaly_alerts` record | Web + Mobile |
| **Offline Mobile Sync** | Reconnect or tap Sync (`/mobile/sync`) | Replays SQLite `sync_queue` with UUID `client_mutation_id` idempotency + uploads queued photos via multipart | Mobile → API |

---

## 2. Complete Module Inventory (`A` – `U`)

### A. Management Dashboard (`/dashboard`)
- **12 Clickable KPI Cards:** Total Projects, Active Projects, Total Project Value, Purchase Value, Inventory Value, Pending Approvals, Pending RA Bills, Receivables, Payables, BG Exposure, LC Exposure, Machinery Utilization.
- **Widgets & Charts:** Management Attention exceptions, Pending Actions & Approvals, Project Progress %, Projected Monthly Cash Receipts, Project Portfolio, Recent System Activity.
- **Global Topbar:** Context Filters (`Project`, `Period`), Command Palette (`⌘K`) across 6 entity types, AI Assistant shortcut, Notifications Bell, Profile Menu.

### B. Company Management (`/settings`, `/superadmin`)
- Company Profile (Legal name, GSTIN, PAN, CIN, address, contact).
- Multi-Branch Management (Head Office & regional branches).
- Financial Year Management (`FY 2026-27`, active FY toggle).
- Super Admin Tenant Provisioning (`/superadmin`) for creating and overseeing multiple companies.

### C. Project Management & Project 360 (`/project-360`, `/projects`)
- Project Creation & Status Tracking (`planning`, `active`, `on_hold`, `completed`).
- Project Sites with GPS coordinates (`latitude`, `longitude`) and Site Incharge assignment.
- Project Team assignment (`project_team_members`) enforcing project-level access isolation for non-admin users.
- Unified **Project 360° Cockpit**: Contract Value, RA Billed, Receivables, BG Exposure, and recent DPRs.

### D. Project Planning (`/project-planning/*`)
- Work Breakdown Structure (`wbs_nodes`) with allocated budgets.
- Activity Planning & BOQ quantities (`project_activities`), dependencies (`FS`, `SS`, `FF`, `SF`), and Milestone Risk Register (`project_milestones`).
- Baseline snapshots (`project_baselines`) for Planned vs Actual tracking.

### E. Daily Progress Report — DPR (`/dpr/*` & Mobile)
- DPR Register & Creation Form with auto-computed cumulative & balance BOQ quantities.
- Weather conditions (`clear`, `cloudy`, `rain`, `heavy_rain`), Labour headcount, Machinery hours, Hindrance notes, Tomorrow's plan, Engineer/Supervisor remarks.
- DPR Approval Workflow (`submitted` → `approved` / `rejected`).
- Site Issues Register (`/dpr/site-issues`) with severity tags.

### F. Purchase Management (`/purchase/*`)
- Purchase Requisitions / Material Indents (`/purchase/requisitions`) with priority (`normal`, `urgent`, `critical`) and mobile GPS capture.
- RFQs (`/purchase/rfq`) & Vendor Quotations (`/purchase/quotations`).
- **Comparative Statement & AI Vendor Recommendation** (`/purchase/comparison`) with configurable weights (`Price 35%`, `Delivery 25%`, `Quality 20%`, `QAP-TPI 10%`, `Past Perf 10%`).
- Purchase Orders (`/purchase/orders`), multi-level Approval Queue (`/purchase/approvals`), QAP & TPI (`/purchase/qap`), GRN Register (`/purchase/grn`), Supply Delay Tracking (`/purchase/supply-tracking`), Purchase Invoices, Returns, and Vendor Payments.

### G. Inventory & Store Management (`/inventory/*`)
- Material Master (`/inventory/items`) with UOMs, Categories, Minimum Stock Levels, and QR/Barcode tags (`AST-DI350-VITA`).
- Item 360° Detail (`/inventory/item/:id`) with generated QR code image, location-wise stock, and stock ledger.
- Warehouses & Site Stores (`/inventory/locations`), Material Transfers (`/inventory/transfers`), Site Issues (`/inventory/issues`), Physical Stock Verification, and Inventory Valuation (`/inventory/valuation`).

### H. Vendor Management (`/vendors`)
- Vendor registration, GSTIN/PAN, contact details, performance ratings, and outstanding payables balance.

### I. Subcontractor Management (`/subcontractors`)
- Subcontractor Master, Work Allocations, Progress tracking, and Subcontractor Bills (Gross, Retention, TDS, Net Payable).

### J. Labour Management (`/labour/*` & Mobile)
- Employee/Worker Master (`/labour`) with daily wages and trade roles.
- Daily Attendance Marking (`/labour/attendance`) with `Present` / `Half Day` / `Absent`, Working Hours, and Overtime.
- MIS Reports (`/labour/reports`).

### K. Machinery & Fleet Management (`/machinery/*` & Mobile)
- Asset Master (`/machinery/assets`) & Asset 360° Detail (`/machinery/assets/:id`).
- Daily Meter Readings (`/machinery/readings`) auto-updating `current_hours`.
- Fuel Consumption Logs (`/machinery/fuel`) with automated AI anomaly flagging.
- Preventive & Breakdown Maintenance (`/machinery/maintenance`) and Utilization overview.

### L. Site Management (`/project-360`, `/dpr`, `/mobile-app`)
- Site registry, geotagged site coordinates, site photos/documents, site issues, and site-level store tracking.

### M. Measurement Book — MB (`/measurement-books`)
- L × B × D dimension-based quantity calculation (`mb_items`), contractor/project linkage, and Engineer/Admin Approve & Reject workflow.

### N. Work Order Management (`/work-orders`)
- Subcontractor Work Order creation, contract value, billed amount, progress %, and approval workflow.

### O. Sales, Billing & Invoicing (`/sales/*`)
- Sales Dashboard, Project-wise Billing Summary, RA Bills Register (`/sales/ra-bills`), New RA Bill (`/sales/ra-bills/new`), RA Bill Detail & Payment Posting (`/sales/ra-bills/:id`), and Receivables Ageing (`0-30`, `31-60`, `61-90`, `90+` days) with Excel/PDF exports.

### P. Accounts, Finance & Expenses (`/finance/*`, `/expenses`)
- **Treasury & Banking:** Bank Accounts & Credit Limit Utilization, Bank Guarantees (`/finance/bg`) with margin calculation & expiry alerts, Letters of Credit (`/finance/lc`), Creditors & Ageing, Monthly Cash Flow Forecast, and 8 Finance Excel/PDF Reports.
- **Accounts & Expenses (`/expenses`):** Project/Purchase/Labour/Machinery/Site Petty expenses and Payment/Receipt/Contra Vouchers.

### Q. Employee & HR Management (`/hr`)
- Departments & Designations, Daily Employee Punch In / Punch Out (with GPS), Leave Requests (`casual`, `sick`, `earned`, `unpaid`) with Approve/Reject, and Company Holiday Calendar.

### R. Document Management (`/documents`)
- Centralized Project Digital Folder with Multer MIME/extension validation, document versioning (`document_versions`), and secure downloads.

### S. Reports & Analytics (`/reports`)
- Hub for Sales, Purchase, Inventory, Finance, DPR, Machinery, and Labour Excel (`.xlsx`) and PDF (`.pdf`) exports generated directly from MySQL records.

### T. Notifications & Approvals (`/notifications`)
- In-app notifications bell & inbox, priority badges, read tracking, and Firebase Cloud Messaging (`fcm_device_tokens`) mobile push integration.

### U. Administration, Security & AI (`/settings/*`, `/ai-assistant`)
- **12 Initial Roles:** `Super Admin`, `Company Admin`, `Project Manager`, `Project Engineer`, `Site Engineer`, `Site Supervisor`, `Purchase Manager`, `Store Manager`, `Accountant`, `HR Manager`, `Employee`, `Viewer` + Custom Role creation.
- **7-Action Permission Matrix:** `view`, `create`, `edit`, `delete`, `approve`, `reject`, `export`.
- **Governance:** Value-based Approval Matrix, Immutable Audit Trail (`web` & `mobile` sources), Security Policies, ERP/Bank/GST Integrations, Backup & Recovery, and Live MySQL-grounded AI Assistant.

---

## 3. Flutter Mobile App Features (`mobile/`)

- **Auth & Security:** JWT Access/Refresh auto-rotation, `flutter_secure_storage`, Profile & Change Password.
- **Offline-First SQLite Engine:** Master data bootstrap cache + outbound `sync_queue` with UUID `client_mutation_id` deduplication and automatic connectivity-triggered sync.
- **Field Modules:** Site Home (`Home`, `Projects`, `Tasks`/Approvals, `Alerts`), Offline DPR (BOQ auto-calc + Weather + Camera/Gallery + GPS), Offline Purchase Request, Offline Labour Attendance, Offline Site Expense Entry, Material Issue, GRN Register, Material Transfers, Machinery Readings & Fuel Logs, QR/Barcode Asset Scanner, and AI Site Assistant.
