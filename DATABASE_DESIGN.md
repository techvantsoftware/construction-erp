# DATABASE_DESIGN.md

> **Database Engine:** MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`)  
> **Design Goals:** Full relational integrity (foreign keys), ACID transactions across financial/inventory/DPR postings, composite indexing for dashboards and registers, immutable audit logging, and offline mobile sync idempotency.

---

## 1. Core Conventions

- **Primary Keys:** `BIGINT UNSIGNED AUTO_INCREMENT` (`id`) on all operational tables, plus human-readable unique business codes (e.g., `VITA-001`, `PO-1024`, `RA-018`, `BG-123456790`, `DPR-2026-002`).
- **Tenant / Company Scoping:** Operational tables carry `company_id` (and `branch_id` / `project_id` where applicable).
- **Timestamps & Soft Delete:** `created_at`, `updated_at`, `deleted_at` (nullable), `created_by`, `updated_by`.
- **Financial Precision:** `DECIMAL(18,2)` for currency (`₹`), `DECIMAL(14,4)` for quantities/rates/weights, `DECIMAL(5,2)` for percentages.
- **Offline Sync Idempotency:** Mobile-creatable tables include `client_mutation_id CHAR(36) NULL UNIQUE`.

---

## 2. Schema Modules & Tables

### 2.1 Company, Auth, RBAC & Governance (Super Admin & Settings)
1. `companies`: `id`, `name`, `legal_name`, `gstin`, `pan`, `cin`, `address`, `phone`, `email`, `logo_url`, `status`
2. `branches`: `id`, `company_id` (FK), `code`, `name`, `city`, `state`, `gstin`, `is_head_office`, `status`
3. `financial_years`: `id`, `company_id` (FK), `label` (e.g. `FY 2026-27`), `start_date`, `end_date`, `is_active`, `is_closed`
4. `roles`: `id`, `company_id` (FK, nullable for system Super Admin), `name` (e.g. `Super Admin`, `Admin`, `Project Manager`, `Site Engineer`, `Site Supervisor`, `Procurement Officer`, `Store Keeper`, `Finance Manager`, `Viewer`), `is_system`
5. `permissions`: `id`, `module_key` (12+ modules), `action_key` (`view`, `create`, `edit`, `approve`, `export`)
6. `role_permissions`: `role_id` (FK), `permission_id` (FK), `allowed` (BOOLEAN), PK `(role_id, permission_id)`
7. `users`: `id`, `company_id` (FK), `branch_id` (FK), `role_id` (FK), `full_name`, `email` (UNIQUE), `phone`, `password_hash`, `two_factor_enabled`, `two_factor_secret`, `status`, `last_login_at`
8. `refresh_tokens`: `id`, `user_id` (FK), `token_hash`, `device_name`, `ip_address`, `expires_at`, `revoked_at`
9. `approval_rules`: `id`, `company_id` (FK), `module_key`, `rule_name`, `min_amount`, `max_amount`, `approver_role_id` (FK), `step_order`, `is_enabled`
10. `approval_instances`: `id`, `company_id` (FK), `module_key`, `entity_id`, `entity_code`, `requested_by` (FK), `current_step`, `status` (`pending`, `approved`, `rejected`)
11. `approval_steps`: `id`, `instance_id` (FK), `step_order`, `approver_role_id` (FK), `acted_by` (FK), `action`, `remarks`, `acted_at`
12. `audit_logs`: `id`, `company_id` (FK), `user_id` (FK), `module_key`, `entity_type`, `entity_id`, `action`, `old_values` (JSON), `new_values` (JSON), `ip_address`, `source` (`web`, `mobile`, `api`), `created_at`
13. `security_policies`: `id`, `company_id` (FK), `policy_key`, `policy_value` (JSON), `is_enabled`, `updated_by`
14. `backup_jobs`: `id`, `company_id` (FK), `job_type` (`database`, `document`, `configuration`, `offsite_replication`), `status`, `file_path`, `size_bytes`, `started_at`, `completed_at`
15. `integrations_config`: `id`, `company_id` (FK), `provider_key` (`tally`, `icici`, `hdfc`, `sbi`, `axis`, `gst`), `display_name`, `status`, `config_encrypted` (TEXT), `last_sync_at`

### 2.2 Projects & Project Planning
16. `projects`: `id`, `company_id`, `branch_id`, `code` (UNIQUE, e.g. `VITA-001`), `name`, `client_name`, `contract_value`, `budget_amount`, `start_date`, `end_date`, `progress_pct`, `status` (`planning`, `active`, `on_hold`, `completed`)
17. `project_sites`: `id`, `project_id` (FK), `code`, `name`, `location`, `latitude`, `longitude`, `site_incharge_id` (FK `users`)
18. `project_team_members`: `id`, `project_id` (FK), `user_id` (FK), `project_role`, `assigned_at`
19. `wbs_nodes`: `id`, `project_id` (FK), `parent_id` (FK self), `wbs_code`, `title`, `budget_allocated`, `sort_order`
20. `project_activities`: `id`, `project_id` (FK), `wbs_node_id` (FK), `activity_code`, `name`, `unit`, `boq_qty`, `actual_qty`, `planned_start`, `planned_end`, `actual_start`, `actual_end`, `progress_pct`, `assigned_user_id` (FK), `status`
21. `activity_dependencies`: `id`, `predecessor_id` (FK `project_activities`), `successor_id` (FK `project_activities`), `dependency_type` (`FS`, `SS`, `FF`, `SF`), `lag_days`
22. `project_milestones`: `id`, `project_id` (FK), `name`, `target_date`, `actual_date`, `status`, `risk_level`
23. `project_baselines`: `id`, `project_id` (FK), `baseline_name`, `snapshot_json` (JSON), `created_by`, `created_at`

### 2.3 Sales & Billing (RA Bills & Receivables)
24. `ra_bills`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `bill_no` (UNIQUE, e.g. `RA-018`), `work_portion`, `bill_date`, `submitted_date`, `bill_amount`, `retention_amount`, `security_deposit`, `gst_amount`, `cheque_amount`, `received_amount`, `balance_amount`, `due_date`, `status` (`draft`, `submitted`, `certified`, `partially_paid`, `paid`)
25. `ra_bill_items`: `id`, `ra_bill_id` (FK), `wbs_node_id` (FK), `description`, `unit`, `boq_qty`, `prev_qty`, `current_qty`, `rate`, `amount`
26. `ra_bill_payments`: `id`, `ra_bill_id` (FK), `payment_date`, `amount`, `mode`, `reference_no`, `bank_account_id` (FK), `remarks`

### 2.4 Vendors & Purchase Management
27. `vendors`: `id`, `company_id`, `vendor_code` (UNIQUE), `name`, `category`, `gstin`, `pan`, `contact_person`, `phone`, `email`, `address`, `bank_details` (JSON), `rating`, `status`
28. `vendor_documents`: `id`, `vendor_id` (FK), `doc_type`, `document_id` (FK `documents`), `expiry_date`, `verified`
29. `purchase_requisitions`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `pr_no` (UNIQUE), `requested_by` (FK), `required_date`, `priority` (`normal`, `urgent`, `critical`), `status`, `remarks`, `latitude`, `longitude`, `client_mutation_id`
30. `pr_items`: `id`, `pr_id` (FK), `material_id` (FK), `requested_qty`, `uom_id` (FK), `estimated_rate`, `remarks`
31. `rfqs`: `id`, `company_id`, `pr_id` (FK), `rfq_no` (UNIQUE), `issue_date`, `closing_date`, `status`
32. `rfq_items`: `id`, `rfq_id` (FK), `material_id` (FK), `qty`, `uom_id` (FK)
33. `rfq_vendors`: `id`, `rfq_id` (FK), `vendor_id` (FK), `invited_at`
34. `vendor_quotations`: `id`, `rfq_id` (FK), `vendor_id` (FK), `quotation_no` (UNIQUE), `quote_date`, `valid_until`, `delivery_days`, `total_amount`, `quality_score`, `qap_tpi_score`, `composite_score`, `status`
35. `quotation_items`: `id`, `quotation_id` (FK), `material_id` (FK), `qty`, `unit_rate`, `gst_pct`, `amount`
36. `purchase_orders`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `vendor_id` (FK), `rfq_id` (FK), `quotation_id` (FK), `po_no` (UNIQUE, e.g. `PO-1024`), `po_date`, `expected_delivery_date`, `subtotal`, `gst_amount`, `total_amount`, `payment_terms`, `status` (`draft`, `pending_approval`, `approved`, `partially_received`, `completed`, `cancelled`)
37. `po_items`: `id`, `po_id` (FK), `material_id` (FK), `ordered_qty`, `received_qty`, `unit_rate`, `gst_pct`, `line_total`
38. `qap_records`: `id`, `po_id` (FK), `qap_no` (UNIQUE), `title`, `status`, `document_id` (FK), `approved_by`, `approved_at`
39. `tpi_inspections`: `id`, `po_id` (FK), `tpi_no` (UNIQUE), `agency_name`, `inspection_date`, `inspector_name`, `result` (`pending`, `passed`, `conditional`, `failed`), `remarks`, `document_id` (FK)
40. `grns`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `po_id` (FK), `vendor_id` (FK), `grn_no` (UNIQUE), `challan_no`, `received_date`, `received_by` (FK), `status` (`draft`, `confirmed`), `client_mutation_id`
41. `grn_items`: `id`, `grn_id` (FK), `po_item_id` (FK), `material_id` (FK), `location_id` (FK), `received_qty`, `accepted_qty`, `rejected_qty`, `condition_status`
42. `supply_tracking_logs`: `id`, `po_id` (FK), `expected_date`, `revised_date`, `delay_days`, `status`, `remarks`
43. `purchase_invoices`: `id`, `company_id`, `vendor_id` (FK), `po_id` (FK), `grn_id` (FK), `invoice_no`, `invoice_date`, `due_date`, `subtotal`, `gst_amount`, `total_amount`, `paid_amount`, `status`
44. `purchase_returns`: `id`, `grn_id` (FK), `vendor_id` (FK), `return_no`, `return_date`, `total_amount`, `reason`, `status`
45. `vendor_payments`: `id`, `company_id`, `vendor_id` (FK), `invoice_id` (FK), `payment_date`, `amount`, `mode`, `reference_no`, `bank_account_id` (FK)

### 2.5 Inventory & Store Management
46. `material_categories`: `id`, `company_id`, `name`, `code`
47. `units_of_measure`: `id`, `code`, `name`
48. `materials`: `id`, `company_id`, `category_id` (FK), `uom_id` (FK), `item_code` (UNIQUE, e.g. `INV-1001`), `qr_code` (UNIQUE), `name`, `specification`, `min_stock_level`, `standard_rate`, `status`
49. `inventory_locations`: `id`, `company_id`, `project_id` (FK, nullable for central warehouse), `site_id` (FK, nullable), `code`, `name`, `location_type` (`warehouse`, `site_store`)
50. `inventory_stock`: `id`, `material_id` (FK), `location_id` (FK), `qty_on_hand`, `condition_status` (`good`, `damaged`, `quarantine`), `avg_unit_cost`, UNIQUE `(material_id, location_id, condition_status)`
51. `stock_ledger`: `id`, `company_id`, `material_id` (FK), `location_id` (FK), `txn_type` (`IN_GRN`, `OUT_ISSUE`, `OUT_TRANSFER`, `IN_TRANSFER`, `IN_RETURN`, `ADJUSTMENT`), `ref_type`, `ref_id`, `qty_delta`, `balance_after`, `unit_cost`, `created_by`, `created_at`
52. `material_transfers`: `id`, `company_id`, `transfer_no` (UNIQUE), `from_location_id` (FK), `to_location_id` (FK), `transfer_date`, `status`, `requested_by`, `approved_by`, `client_mutation_id`
53. `material_transfer_items`: `id`, `transfer_id` (FK), `material_id` (FK), `qty`, `remarks`
54. `material_issues`: `id`, `project_id` (FK), `site_id` (FK), `location_id` (FK), `issue_no` (UNIQUE), `issued_to`, `issue_date`, `purpose`, `status`, `client_mutation_id`
55. `material_issue_items`: `id`, `issue_id` (FK), `material_id` (FK), `qty`, `returned_qty`
56. `stock_verifications`: `id`, `location_id` (FK), `verification_no` (UNIQUE), `verified_date`, `verified_by`, `status`
57. `stock_verification_items`: `id`, `verification_id` (FK), `material_id` (FK), `system_qty`, `physical_qty`, `variance_qty`, `remarks`

### 2.6 Tendering
58. `tenders`: `id`, `company_id`, `tender_no` (UNIQUE, e.g. `TND-2026-014`), `title`, `authority`, `category`, `estimated_value`, `emd_amount`, `submission_deadline`, `bid_amount`, `win_probability_pct`, `current_rank`, `status` (`identified`, `evaluating`, `submitted`, `won`, `lost`, `cancelled`)
59. `tender_prebid_queries`: `id`, `tender_id` (FK), `query_no`, `clause_ref`, `question`, `authority_reply`, `status`, `due_date`
60. `tender_evaluations`: `id`, `tender_id` (FK), `stage` (`technical`, `commercial`), `is_qualified`, `score`, `remarks`, `evaluated_by`
61. `tender_competitors`: `id`, `tender_id` (FK), `competitor_name`, `quoted_amount`, `rank_position`, `is_winner`

### 2.7 Machinery & Fleet
62. `machinery_assets`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `asset_code` (UNIQUE, e.g. `SVJ1`), `qr_code` (UNIQUE), `name`, `category`, `registration_no`, `make_model`, `fuel_type`, `standard_avg_per_hr`, `current_hours`, `status` (`active`, `idle`, `maintenance`, `retired`)
63. `machinery_readings`: `id`, `asset_id` (FK), `project_id` (FK), `reading_date`, `opening_reading`, `closing_reading`, `hours_worked`, `recorded_by`, `client_mutation_id`
64. `machinery_fuel_logs`: `id`, `asset_id` (FK), `project_id` (FK), `log_date`, `fuel_liters`, `cost_amount`, `meter_reading`, `computed_avg`, `is_anomaly`, `recorded_by`, `client_mutation_id`
65. `machinery_maintenance`: `id`, `asset_id` (FK), `maintenance_type` (`preventive`, `breakdown`), `scheduled_date`, `completed_date`, `next_due_hours`, `cost_amount`, `vendor_id` (FK), `status`, `notes`

### 2.8 Finance & Banking
66. `bank_accounts`: `id`, `company_id`, `bank_name`, `branch_name`, `account_no_masked`, `ifsc_code`, `sanctioned_limit`, `utilized_limit`, `current_balance`, `status`
67. `bank_guarantees`: `id`, `company_id`, `project_id` (FK), `bank_account_id` (FK), `bg_no` (UNIQUE, e.g. `BG-123456790`), `bg_type` (`performance`, `advance`, `bid_bond`, `retention`), `beneficiary`, `amount`, `margin_money_pct`, `margin_amount`, `commission_pct`, `issue_date`, `expiry_date`, `claim_expiry_date`, `status`
68. `bg_lifecycle_events`: `id`, `bg_id` (FK), `stage`, `event_date`, `remarks`, `acted_by`
69. `letters_of_credit`: `id`, `company_id`, `project_id` (FK), `vendor_id` (FK), `bank_account_id` (FK), `lc_no` (UNIQUE), `amount`, `margin_money_pct`, `issue_date`, `expiry_date`, `status`
70. `cash_flow_forecasts`: `id`, `company_id`, `project_id` (FK, nullable), `month_label`, `expected_receipts`, `planned_payments`, `opening_cash`, `projected_closing_cash`

### 2.9 DPR, Labour, QC & Subcontractors
71. `dpr_reports`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `dpr_no` (UNIQUE, e.g. `DPR-2026-002`), `report_date`, `weather` (`clear`, `cloudy`, `rain`, `heavy_rain`), `engineer_id` (FK), `supervisor_id` (FK), `work_summary`, `tomorrow_plan`, `hindrance_notes`, `engineer_remarks`, `supervisor_remarks`, `status` (`draft`, `submitted`, `approved`, `rejected`), `latitude`, `longitude`, `client_mutation_id`
72. `dpr_work_items`: `id`, `dpr_id` (FK), `activity_id` (FK `project_activities`), `boq_qty`, `prev_qty`, `today_qty`, `total_qty`, `balance_qty`
73. `dpr_labour_entries`: `id`, `dpr_id` (FK), `trade_category`, `headcount`, `hours_worked`
74. `dpr_material_entries`: `id`, `dpr_id` (FK), `material_id` (FK), `qty_consumed`
75. `dpr_machinery_entries`: `id`, `dpr_id` (FK), `asset_id` (FK), `hours_used`, `idle_hours`
76. `dpr_site_issues`: `id`, `dpr_id` (FK, nullable), `project_id` (FK), `site_id` (FK), `title`, `severity`, `description`, `assigned_to`, `status`, `resolved_at`
77. `employees`: `id`, `company_id`, `project_id` (FK), `site_id` (FK), `emp_code` (UNIQUE), `full_name`, `trade_role`, `daily_wage`, `phone`, `status`
78. `labour_attendance`: `id`, `project_id` (FK), `site_id` (FK), `employee_id` (FK), `attendance_date`, `status` (`present`, `half_day`, `absent`), `working_hours`, `overtime_hours`, `recorded_by`, UNIQUE `(employee_id, attendance_date)`
79. `qc_inspections`: `id`, `project_id` (FK), `site_id` (FK), `qc_no` (UNIQUE, e.g. `QC-2026-041`), `activity_id` (FK), `inspection_date`, `stage`, `result`, `inspector_id` (FK)
80. `qc_test_reports`: `id`, `qc_inspection_id` (FK), `test_name`, `sample_ref`, `standard_spec`, `observed_value`, `passed`, `document_id` (FK)
81. `ncr_reports`: `id`, `project_id` (FK), `site_id` (FK), `ncr_no` (UNIQUE), `description`, `severity`, `root_cause`, `corrective_action`, `status` (`open`, `in_progress`, `closed`), `closed_at`
82. `subcontractors`: `id`, `company_id`, `code` (UNIQUE), `name`, `trade`, `gstin`, `pan`, `phone`, `status`
83. `subcontractor_allocations`: `id`, `subcontractor_id` (FK), `project_id` (FK), `wbs_node_id` (FK), `work_description`, `contract_amount`, `start_date`, `end_date`, `status`
84. `subcontractor_bills`: `id`, `allocation_id` (FK), `subcontractor_id` (FK), `bill_no`, `bill_date`, `gross_amount`, `retention_amount`, `tds_amount`, `net_payable`, `paid_amount`, `status`

### 2.10 Shared Documents, Notifications, AI Anomalies & Mobile Sync
85. `documents`: `id`, `company_id`, `project_id` (FK, nullable), `module_key`, `entity_type`, `entity_id`, `category`, `title`, `current_version`, `status`, `uploaded_by` (FK), `created_at`
86. `document_versions`: `id`, `document_id` (FK), `version_no`, `file_name`, `mime_type`, `size_bytes`, `storage_path`, `uploaded_by` (FK), `created_at`
87. `notifications`: `id`, `company_id`, `user_id` (FK), `module_key`, `priority` (`low`, `medium`, `high`, `critical`), `title`, `message`, `channel_in_app`, `channel_email`, `channel_push`, `link_route`, `is_read`, `created_at`
88. `fcm_device_tokens`: `id`, `user_id` (FK), `platform` (`android`, `ios`), `fcm_token` (UNIQUE), `updated_at`
89. `ai_anomaly_alerts`: `id`, `company_id`, `project_id` (FK), `module_key`, `severity`, `title`, `description`, `entity_ref`, `status` (`open`, `acknowledged`, `resolved`), `detected_at`
90. `mobile_sync_queue`: `id`, `user_id` (FK), `client_mutation_id` (UNIQUE), `entity_type`, `payload_json` (JSON), `status` (`processed`, `failed`), `server_entity_id`, `processed_at`

### 2.11 Expansion Modules (`002_erp_expansion.sql`)
91. `measurement_books` & 92. `mb_items`: L×B×D site measurement records & contractor linkage with approval status and soft deletes.
93. `work_orders`: Subcontractor work orders, contract value, billed amount, progress %, and approval status.
94. `expenses` & 95. `payment_vouchers`: Project/purchase/labour/machinery/site petty expenses (with `client_mutation_id` for offline mobile sync) and bank/cash payment/receipt/contra vouchers.
96. `departments`, 97. `designations`, 98. `employee_punch_logs`, 99. `leave_requests`, 100. `holidays`: Full HR, attendance punch in/out (with GPS), leave approval workflow, and holiday calendar.
- `permissions.action_key` supports all 7 actions: `view`, `create`, `edit`, `delete`, `approve`, `reject`, `export`.

---

## 3. Indexing & Transaction Rules

- **Composite Indexes:**
  - `(company_id, project_id, status, created_at)` on transactional registers (`ra_bills`, `purchase_orders`, `grns`, `dpr_reports`, `tenders`).
  - `(material_id, location_id, created_at)` on `stock_ledger`.
  - `(company_id, expiry_date, status)` on `bank_guarantees` and `letters_of_credit`.
  - `(company_id, module_key, created_at)` on `audit_logs`.
- **Mandatory Row Locking (`SELECT ... FOR UPDATE`):**
  - Stock deductions (`material_issues`, `material_transfers`), GRN confirmation (`po_items.received_qty`), and RA Bill / Vendor payment updates execute inside `BEGIN ... COMMIT` transactions with row-level locks to prevent negative stock or double-billing.
