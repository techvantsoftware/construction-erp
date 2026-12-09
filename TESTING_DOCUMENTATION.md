# TESTING_DOCUMENTATION.md

## 1. Automated Backend Unit Tests
Location: `backend/tests/api.test.js` (uses Node.js 22 built-in `node:test` runner).
```bash
cd backend
npm test
```

## 2. Integration & Workflow Verification Checklist

| Area | Verification Scenario | Expected Result |
| :--- | :--- | :--- |
| **Auth & JWT** | `POST /auth/login` with `admin@demo.com` / `demo123`, then `POST /auth/refresh` | Issues 15m access token + rotates 7d hashed refresh token |
| **Company Isolation** | Query `/purchase/orders` or `/sales/ra-bills` as Tenant A vs Tenant B | Strict `company_id` filter prevents cross-tenant data leakage |
| **Project Access** | Non-admin user requests `/projects/:id/360` for unassigned project | Returns `403 Forbidden` via `enforceProjectAccess` |
| **7-Action RBAC** | Toggle `view/create/edit/delete/approve/reject/export` in `/settings/roles` | Enforced immediately by `requirePermission` on API |
| **GRN → Inventory** | `POST /purchase/grn/:id/confirm` | Atomically updates `inventory_stock` and writes `stock_ledger` (`IN_GRN`) |
| **RA Bill → Receivables** | `POST /sales/ra-bills/:id/payments` | Decrements `balance_amount` and updates status (`partially_paid` / `paid`) |
| **Machinery Fuel AI** | `POST /machinery/fuel` >15% above `standard_avg_per_hr` | Flags `is_anomaly=1` and inserts `ai_anomaly_alerts` row |
| **Mobile Offline Sync** | Queue DPR/PR/Attendance/Expense offline in Flutter SQLite & replay `/mobile/sync` | Idempotent `client_mutation_id` prevents duplicate MySQL inserts |
| **File Upload Security** | Upload `.exe` or oversized file to `/documents/upload` | Rejected with `400 Bad Request` by Multer `fileFilter` |
