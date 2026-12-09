# PROTOTYPE_ANALYSIS.md

> **Source Prototype:** `https://erp-for-construction.lovable.app/login`  
> **Prototype Label:** `Techvant Infra Pvt. Ltd. — Construction & Infrastructure Enterprise Resource Planning` (`Phase 1 — Foundation build / v1.0.0 prototype`)  
> **Inspection Scope:** Full desktop (`1440×900`) and mobile (`390×844`) inspection across authentication, global shell, all 19 web modules, settings/governance, and standalone mobile (`/m/*`) flows.

---

## 1. Authentication & Login (`/login`)

- **Title:** `Sign in — Construction ERP`
- **Layout:** 50/50 split screen on desktop (`1440×900`):
  - **Left Panel (Dark Navy `#141D2B`):** Hard-hat brand icon, `Techvant Infra Pvt. Ltd.` / `Construction ERP`, tagline *"One platform for projects, procurement, billing and site operations."*, 3 live summary KPIs (`₹148.5 Cr` Project value, `12` Projects, `71%` Fleet utilisation), footer *"Techvant Infra Pvt. Ltd. • Prototype build for requirement validation"*.
  - **Right Panel (`#F8FAFC` / `#FFFFFF` card):** Blue hard-hat badge, heading `Sign in`, subtitle *"Enter your enterprise credentials to continue."*
- **Form Fields & Controls:**
  - `Email` input (demo pre-fill: `admin@demo.com`)
  - `Password` input (masked; demo pre-fill: `demo123`)
  - No role selector on `/login`
  - Primary blue `Sign in` button + secondary `Continue as Demo` button
  - Visible demo credentials banner: `Demo credentials: admin@demo.com / demo123`
- **Behavior:** Clicking `Sign in` displays toast `"Signed in as Admin"` and navigates to `/dashboard`.

---

## 2. Design System & Global App Shell

### 2.1 Visual Tokens
- **Sidebar:** Dark navy (`#141D2B`), white/muted-slate navigation items, active/expanded highlights, footer `"Phase 1 — Foundation build / v1.0.0 prototype"`.
- **Main Canvas & Cards:** Off-white canvas (`#F8FAFC`), crisp `#FFFFFF` cards with subtle `1px` borders, primary enterprise blue (`#1D4ED8` / `#2563EB`) buttons.
- **Semantic Status Badges:**
  - Green: `approved` / `active` / `online` / `qualified`
  - Amber: `pending` / `warning` / `expiring`
  - Red: `high` / `critical` / `rejected` / `expired` / `overdue`
  - Soft Blue/Purple: `info` / `Prototype AI`
- **Typography:** Clean geometric sans-serif UI typography with tabular numerals (`₹ Cr`, `₹ L`, quantities, percentages).

### 2.2 Global Topbar
- `Toggle Sidebar` button (collapses sidebar on desktop; opens slide-over drawer on mobile/tablet)
- Company header: `Techvant Infra Pvt. Ltd. — Construction & Infrastructure Enterprise Resource Planning`
- `Context filters` popover:
  - `Project`: `All Projects`, `VITA-001`, `BEV-002`, `LC-003`
  - `Site`: `Vita Site`, etc.
  - `Period`: `Today`, `This Week`, `This Month`, `This Quarter`, `FY 2026-27`
- `Search projects, POs, materials… ⌘K` command-palette modal
- `AI Assistant` quick link (`/ai-assistant`)
- `Notifications` bell with unread count badge (`3`) & popover (6 recent items)
- User profile dropdown (`RD` / `Rahul Deshmukh` / `Admin` / `Techvant Infra Pvt. Ltd.` → `Profile`, `Preferences`, `Notifications`, `Logout`)

### 2.3 Sidebar Menu Hierarchy (19 Top-Level Items)
1. `Dashboard` (`/dashboard`)
2. `Sales & Billing` (`/sales`, `/sales/projects`, `/sales/ra-bills`, `/sales/ra-bills/new`, `/sales/receivables`)
3. `Purchase` (`/purchase`, `/purchase/requisitions`, `/purchase/rfq`, `/purchase/quotations`, `/purchase/comparison`, `/purchase/orders`, `/purchase/approvals`, `/purchase/qap`, `/purchase/tpi`, `/purchase/grn`, `/purchase/supply-tracking`)
4. `Inventory` (`/inventory`, `/inventory/items`, `/inventory/locations`, `/inventory/transfers`, `/inventory/issues`, `/inventory/stock-verification`, `/inventory/valuation`, `/inventory/documents`)
5. `Tendering` (`/tendering`, `/tendering/tenders`, `/tendering/tenders/create`, `/tendering/pre-bid`, `/tendering/documents`, `/tendering/evaluation`, `/tendering/history`)
6. `Machinery` (`/machinery`, `/machinery/assets`, `/machinery/readings`, `/machinery/fuel`, `/machinery/maintenance`, `/machinery/utilization`, `/machinery/documents`)
7. `Finance` (`/finance`, `/finance/banks`, `/finance/bg`, `/finance/bg/create`, `/finance/lc`, `/finance/lc/create`, `/finance/creditors`, `/finance/ageing`, `/finance/cash-flow`, `/finance/documents`, `/finance/integrations`, `/finance/reports`)
8. `DPR` (`/dpr`, `/dpr/create`, `/dpr/site-report`, `/dpr/site-issues`, `/dpr/documents`)
9. `Project Planning` (`/project-planning`, `/project-planning/projects`, `/project-planning/schedule`, `/project-planning/gantt`, `/project-planning/resources`)
10. `Labour` (`/labour`, `/labour/attendance`, `/labour/reports`)
11. `Quality Control` (`/qc`, `/qc/tests`, `/qc/ncr`)
12. `Subcontractors` (`/subcontractors`)
13. `Project 360` (`/project-360`)
14. `Reports` (`/reports`)
15. `Documents` (`/documents`)
16. `Notifications` (`/notifications`)
17. `AI Assistant` (`/ai-assistant`, `/ai-assistant/documents`, `/ai-assistant/anomalies`)
18. `Mobile App` (`/mobile-app`, `/mobile`)
19. `Settings` (`/settings`, `/settings/users`, `/settings/roles`, `/settings/approval-matrix`, `/settings/audit-trail`, `/settings/documents`, `/settings/integrations`, `/settings/security`, `/settings/backup`)

---

## 3. Complete Module & Page Inventory

### 3.1 Management Dashboard (`/dashboard`)
- **Header:** `Management Dashboard — Construction ERP`, context subtitle (`VITA-001 • Vita Site • this month`), `Export` button, `+ New Entry` dropdown.
- **12 Clickable KPI Cards:** `Total Projects` (`12`), `Active Projects` (`8`, `+1 MoM`), `Total Project Value` (`₹148.5 Cr`), `Purchase Value` (`₹42.8 Cr`), `Inventory Value` (`₹8.6 Cr`), `Pending Approvals` (`14`), `Pending RA Bills` (`5`, `₹12.4 Cr`), `Receivables` (`₹21.7 Cr`), `Payables` (`₹13.9 Cr`), `BG Exposure` (`₹9.4 Cr`), `LC Exposure` (`₹4.2 Cr`), `Machinery Utilization` (`71%`).
- **Exception & AI Panels:** `Management Attention` (9 clickable severity-tagged exceptions), `AI Management Summary` (6 insights with `View details`), `AI Management Insights` (4 cards: Schedule risk, Rate variance, Abnormal fuel consumption, Approvals SLA), `AI Action Centre` (`Needs Attention`, `Recommended Actions`, `Risk Alerts`, `Pending Approvals` with `Review & Confirm`).
- **7 Charts:** `Project Progress`, `Budget vs Actual`, `Purchase Trend`, `Receivables vs Payables`, `Tender Win / Loss`, `Machinery Utilization`, `Inventory Consumption`.
- **Operational Lists:** `Pending Actions` (8 items), `Recent Notifications` (6 items), `Project Portfolio` (`VITA-001` 62%, `BEV-002` 48%, `LC-003` 31%), `Recent Activity`, `PO-1024 Approval Trail` (5-step timeline).

### 3.2 Sales & Billing (`/sales/*`)
- `/sales`: 8 KPIs, 4 charts, `Project-wise RA Bill Summary` table (row selection checkboxes + subtotals + Grand Total), `Automatic Aging Alerts`, 4 `AI Management Insights`.
- `/sales/projects`: 3 project billing summary cards + `Project-wise RA Bill Summary` table.
- `/sales/ra-bills`: `Export Excel`, `Export PDF`, `+ New RA Bill`; filters (`Project`, `Site`, `Status`, `Dates`, `Min/Max ₹`, `Search`); 14-column table (`RA Bill No.`, `Project`, `Work Portion`, `Bill Date`, `Bill Amount`, `Submitted`, `Received`, `Retention`, `Security Deposit`, `GST`, `Cheque Amount`, `Payment Received`, `Balance`, `Status`).
- `/sales/ra-bills/new`: 4-step AI/OCR document dropzone + 10-field manual RA Bill form (`Retention` requires manual entry; `Save Draft` / `Submit` / `Cancel`).
- `/sales/ra-bills/:id` (e.g., `RA-018`): Status combobox, `Export`, cross-module links, 3 tabs (`Bill Details`, `Document`, `Timelines`).
- `/sales/receivables`: 4 ageing-bucket KPIs, `Receivables Aging` chart, 11-column receivables table, `Automatic Aging Alerts`.

### 3.3 Purchase (`/purchase/*`)
- `/purchase`: Procurement KPIs, charts, alerts.
- `/purchase/requisitions` & `/purchase/requisitions/create`: Indent/PR register & creation form.
- `/purchase/rfq` & `/purchase/rfq/create`: RFQ register & `RFQ-206` creation form (PR selector, Items checkboxes, Vendors checkboxes).
- `/purchase/quotations` & `/purchase/quotations/:id`: Vendor quotation list & detail view.
- `/purchase/comparison`: Comparative statement with `AI Vendor Recommendation` and configurable scoring weights (`Price 35%`, `Delivery 25%`, `Quality 20%`, `QAP-TPI 10%`, `Past Perf 10%`).
- `/purchase/orders`, `/purchase/orders/create`, `/purchase/orders/:id`: PO register, creation form, PO detail with 5-step approval trail.
- `/purchase/approvals`: Pending PO approval queue + value-threshold configuration.
- `/purchase/qap`: QAP Register, warning banner, 4-step AI/OCR `Upload QAP Document` dropzone, QAP documents list.
- `/purchase/tpi`: TPI Register + `Inspection Detail` form.
- `/purchase/grn` & `/purchase/grn/create`: GRN Register with `Confirm GRN`, AI/OCR Delivery Challan Review, and create form.
- `/purchase/supply-tracking`: 15-column Supply Tracking Register tracking delayed vendor schedules.

### 3.4 Inventory (`/inventory/*`)
- `/inventory`: 8 KPIs, 2 charts, `Condition-wise Inventory` table.
- `/inventory/items`: 5 dropdown filters + search + 13-column `Item Master` table.
- `/inventory/locations`: 4 location summary cards + 6-column `Location-wise Stock` table.
- `/inventory/item/:id` (e.g., `INV-1001`): Item 360° page (`Item Information`, `Location Information`, `Received through GRN` link, `Stock Movement` summary, `QR/Barcode` `AST-DI350-VITA` with View/Scan/Print QR, `Activity/Audit Trail`, `Purchase/GRN/Transfer/Maintenance History` tables, `Document History` with Preview/View/Download).
- `/inventory/transfers` & `/inventory/transfers/new`: Transfer Register, Transfer Activity timeline, new transfer form.
- `/inventory/issues` & `/inventory/stock-verification`: Issue logs & physical verification workflows.
- `/inventory/valuation`: 4 KPIs, `Inventory Value by Location` chart, `Location-wise`, `Condition-wise`, and `Item-wise Valuation` tables.
- `/inventory/documents`: 4 KPIs, Type filter/search, Document Register (Preview/View/Download).

### 3.5 Tendering (`/tendering/*`)
- `/tendering`: 10 KPIs (active pipeline & historical wins/losses), charts, deadline alerts.
- `/tendering/tenders`: 5 dropdown filters, date range, search, `Export Excel`, 11-column sortable Tender Register.
- `/tendering/tenders/create`: 17-field Tender Details form.
- `/tendering/tenders/:id` (e.g., `TND-2026-014`): `Update Status`, deadline countdown cards, 5 tabs (`Overview`, `Pre-Bid Queries`, `Documents`, `Evaluation`, `Timeline`), `AI Bid Analysis` (`86%` Win Probability, Recommended Bid Range, Current Rank).
- `/tendering/pre-bid`: `Pre-Bid Deadline Reminders`, `Add Query`, 10-column query table (`View` & `Advance` actions).
- `/tendering/documents`: Filters (`All Tenders`, `All Types`, `All Statuses`, search), `Upload`, sortable 8-column document table (`Preview` / `Download`).
- `/tendering/evaluation`: 3 tabs (`Technical Evaluation`, `Commercial Evaluation`, `L1 / L2 Tracking`), `Toggle Qualified`, `Export Excel`.
- `/tendering/history`: 5 KPIs, `Tender Win / Loss Trend` & `Category-wise Performance` charts, `Historical Tender Records`, Competitor Tracking & L1 Trend.

### 3.6 Machinery (`/machinery/*`)
- `/machinery`: 8 KPIs + utilization/fuel charts.
- `/machinery/assets` & `/machinery/assets/:id` (e.g., `SVJ1`): 28-machine Asset Master (4 filters + search + 11-column sortable table); Asset detail with 5 tabs, `IoT/GPS Telematics (Future Integration)` card, Audit Trail.
- `/machinery/readings`: `Today's Entries`, Reading Register, `Add Reading`.
- `/machinery/fuel`: `Machinery Tracking` table (computes Machine Average), Fuel History, `AI Fuel Efficiency Monitor` flagging abnormal consumption (`+25.4%`).
- `/machinery/maintenance`: Calendar & usage-hour Maintenance Reminders + Maintenance Register.
- `/machinery/utilization`: 4 KPIs, 2 charts, Site-wise cards, `Machine-wise Utilization & Idle Time` table.
- `/machinery/documents`: Machinery documents register.

### 3.7 Finance (`/finance/*`)
- `/finance`: 8 KPIs, 4 charts, BG/LC summaries, `AI Finance Insights`, configurable `BG Expiry Alerts`, `Finance Alert Centre`.
- `/finance/banks`: 4 bank cards (`ICICI`, `HDFC`, `SBI`, `Axis`), `Limit Utilisation` table, `Cash Position (Projected)`, `Bank-wise Exposure` chart, BGs table.
- `/finance/bg`, `/finance/bg/create`, `/finance/bg/:id`: Configurable expiry alerts, BG register; 13-field create form with live calculation, inline validation list, `Save`/`Save as Draft`/`Cancel`, 4-step AI/OCR upload; detail page with Renewal panel, 6-step `BG Lifecycle`, Audit Trail.
- `/finance/lc` & `/finance/lc/create`: 3 KPIs, filters, LC register; 12-field create form with live calculation & validation.
- `/finance/creditors` & `/finance/ageing`: 4 KPIs, `Creditor Ageing` chart, clickable bucket cards (`0-30`, `31-60`, `61-90`, `90+`), `Creditor Summary` + invoice drill-down table.
- `/finance/cash-flow`: 4-month forecast KPIs, 2 charts, `Month-wise Forecast` table, `AI Finance Insights`.
- `/finance/documents`: Filters, 4 KPIs, 4-step AI/OCR `Upload Finance Document` dropzone, document table.
- `/finance/integrations`: `Tally ERP Integration` (Creditors, Invoices, Payments, Receivables sync), `Bank Integration` table, GST connectivity.
- `/finance/reports`: 4 exposure/commission KPIs + 8 standard report cards with `Export Excel` & `Export PDF`.

### 3.8 DPR, Project Planning, Labour & Quality Control
- **DPR (`/dpr/*`):** `/dpr` register, `/dpr/create` form, `/dpr/site-report`, `/dpr/site-issues`, `/dpr/documents`, `/dpr/:id` detail (including `Cost Estimate & Budget vs Actual`).
- **Project Planning (`/project-planning/*`):** `/project-planning` dashboard (KPIs, charts, `AI Project Planning Insights`, `AI Delay Prediction`, Milestones & Delay/Risk Register, Cross-module Flow, 6 Export reports); `/project-planning/projects`; `/project-planning/schedule` (8 sub-views: `WBS`, `Activities`, `Gantt`, `Resources`, `Baseline`, `Progress`, `Schedule Health`); `/project-planning/gantt`; `/project-planning/resources` (`Resource Utilization`, `Material Planning`, `Machinery Planning`, 6 Export cards).
- **Labour (`/labour/*`):** `/labour` Employee Master (8 KPIs, employee table); `/labour/attendance` (per-worker `Present`/`Half Day`/`Absent` toggles, `Overtime` & `Working Hours`, `Save Attendance`); `/labour/reports` (6 MIS report `Generate` cards + `Site-wise Attendance Summary`).
- **Quality Control (`/qc/*`):** `/qc` (4 KPIs, 6-step `QC Workflow`, Inspection table); `/qc/tests` (4 KPIs, Test Reports table); `/qc/ncr` (NCR Register with 3 statuses & detail panel).

### 3.9 Cross-Project, Reporting, Documents, Notifications & AI
- **Subcontractors (`/subcontractors`):** 4 KPIs, 3 tabs (`Master`, `Work Allocation`, `Bills`).
- **Project 360 (`/project-360`):** Project switcher, full metadata, `Contract`/`RA Billed`/`Receivables`/`Exposure` cards, linked cross-module summary cards.
- **Reports (`/reports`):** 29 standard reports across 6 categories.
- **Documents (`/documents`):** `Project Digital Folder` across 14 categories.
- **Notifications (`/notifications`):** `All` / `Unread` / `Read` tabs, multi-channel (`In-App`, `Email`, `Mobile Push`) indicators, module & priority filters.
- **AI Assistant (`/ai-assistant/*`):** Conversational `Ask the ERP` chat + suggested prompt chips (`/ai-assistant`), OCR extraction across 8 document types (`/ai-assistant/documents`), cross-module anomaly feed (`/ai-assistant/anomalies`).

### 3.10 Settings & Governance (`/settings/*`)
Shared sub-navigation across 9 routes:
- `/settings`: 5 tabs (`Profile`, `Company`, `Users & Roles`, `Masters`, `Preferences`).
- `/settings/users`: Filters (`Combobox`, `Search users`), Users table, `Add User`.
- `/settings/roles`: 9 roles + `12×5` module/action `Permission Matrix` + `Save Matrix`.
- `/settings/approval-matrix`: Value-based approval rules table with `Add Rule` and `Enable rule` switches.
- `/settings/audit-trail`: Filterable system-wide action log + `Export`.
- `/settings/documents`: `Document Version History` table with `History` viewer.
- `/settings/integrations`: `Tally ERP Prime 4.1`, `ICICI Bank`, `State Bank of India`, `GST Portal` with `Sync Now`/`Connect`/`Disconnect` & `Add Integration`.
- `/settings/security`: 4 KPIs, 8 security policy rows (Password policy, Session timeout, 2FA, RBAC, AES-256 encryption, Financial data masking, IP allow-list, Audit logging), `Sign-in & System Activity` table.
- `/settings/backup`: `Run Backup Now`, 4 KPIs (`Healthy`, `Last Successful Backup`, `RPO 4 hours`, `RTO 2 hours`), `Backup Jobs` table (`Database`, `Document`, `Configuration`, `Offsite Replication`) with `Restore`.

---

## 4. Mobile App Prototype (`/mobile-app`, `/mobile`, `/m/*`) & Responsive Behavior

- **Web Mobile Hub (`/mobile-app` & `/mobile`):**
  - `/mobile-app`: 4 KPIs, Mobile Users list, Field activity feed, 5 feature toggles (`Offline capture`, `Mandatory photos`, `GPS tagging`, `Mobile approvals`, `AI assistant`).
  - `/mobile`: Embedded mobile preview inside web layout with `Offline mode` switch, `Quick actions`, `Pending approvals` (`Approve` / `Open`).
- **Standalone Site Mobile App (`/m/*`):**
  - Top bar + bottom navigation (`Home`, `Projects`, `Tasks`, `Alerts`).
  - `/m`: Greeting (`Rahul`, `Vita Water Supply Project • Vita Site • Site Supervisor`), `Online` sync indicator + `Sync` button, `Today's Overview` (4 tiles), 9 `Quick Actions` (`/m/purchase-request`, `/m/grn`, `/m/progress`, `/m/reading`, `/m/fuel`, `/m/transfer`, `/m/scan`, `/m/dpr`, `/m/ai`), multilingual/Marathi-Hinglish voice-style AI prompt card, Alerts feed.
  - `/m/purchase-request`: Recent material chips, Material combobox, Quantity, Required date, Priority pills (`normal`/`urgent`/`critical`), Remarks, `Take Photo`/`Gallery`, validated `Submit Request`.
  - `/m/dpr`: Date, Engineer/Supervisor, Project/Site, Work done today, auto-computing `BOQ Qty`/`Previous Qty`/`Today's Qty` → `Total Qty` & `Balance Qty`, Labour/Machinery/Material consumed, Weather pills (`Clear`/`Cloudy`/`Rain`/`Heavy Rain`), Hindrance, Tomorrow's plan.
- **Responsive Viewport (`390×844`):** Sidebar collapses to `Toggle Sidebar` drawer; topbar compacts to icon controls + full-width search; 12 KPI cards reflow into a 2-column grid (long labels need concise wrapping/truncation handling); charts and tables stack vertically.

---

## 5. Prototype Gaps Requiring Production Engineering

1. **Authentication & RBAC:** Prototype uses pre-filled demo credentials without real JWT access/refresh rotation, role-scoped permissions enforcement, or 2FA verification.
2. **Persistence & Transactions:** All tables, forms, approvals, and state transitions are client-side simulated; production requires MySQL 8+ ACID transactions (e.g., GRN → Stock Ledger, RA Bill → Receivables, Approval Matrix routing).
3. **External Integrations & Exports:** Tally ERP, Bank APIs, GST Portal, IoT/GPS telematics, OCR extraction, and PDF/Excel generation are currently simulated UI demos.
4. **Offline Mobile Sync & Media:** Flutter app must replace `/m/*` web routes with native SQLite/Hive offline storage, conflict-safe sync queue, native camera/GPS/QR scanning, and FCM push notifications.
