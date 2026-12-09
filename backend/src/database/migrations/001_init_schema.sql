-- Techvant Construction ERP - Initial MySQL 8+ Schema
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1. Company, Branches, Financial Years, Roles, RBAC, Users
CREATE TABLE IF NOT EXISTS companies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  legal_name VARCHAR(250) NOT NULL,
  gstin VARCHAR(30) NULL,
  pan VARCHAR(20) NULL,
  cin VARCHAR(40) NULL,
  address TEXT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(150) NULL,
  website VARCHAR(200) NULL,
  logo_url VARCHAR(500) NULL,
  status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  gstin VARCHAR(30) NULL,
  is_head_office TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_branch_code (company_id, code),
  CONSTRAINT fk_branches_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financial_years (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(40) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  is_closed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fy_label (company_id, label),
  CONSTRAINT fk_fy_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_role_name (company_id, name),
  CONSTRAINT fk_roles_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  module_key VARCHAR(60) NOT NULL,
  action_key ENUM('view', 'create', 'edit', 'approve', 'export') NOT NULL,
  UNIQUE KEY uq_perm_mod_act (module_key, action_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  allowed TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  branch_id BIGINT UNSIGNED NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30) NULL,
  password_hash VARCHAR(255) NOT NULL,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_secret VARCHAR(120) NULL,
  preferences_json JSON NULL,
  status ENUM('active', 'inactive', 'locked') NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_users_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  device_name VARCHAR(150) NULL,
  ip_address VARCHAR(64) NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approval_rules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  module_key VARCHAR(60) NOT NULL,
  rule_name VARCHAR(150) NOT NULL,
  min_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  max_amount DECIMAL(18,2) NULL,
  approver_role_id BIGINT UNSIGNED NOT NULL,
  step_order INT NOT NULL DEFAULT 1,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ar_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_role FOREIGN KEY (approver_role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approval_instances (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  module_key VARCHAR(60) NOT NULL,
  entity_id BIGINT UNSIGNED NOT NULL,
  entity_code VARCHAR(80) NOT NULL,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  requested_by BIGINT UNSIGNED NOT NULL,
  current_step INT NOT NULL DEFAULT 1,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ai_lookup (company_id, module_key, entity_id),
  CONSTRAINT fk_ai_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_user FOREIGN KEY (requested_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approval_steps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  instance_id BIGINT UNSIGNED NOT NULL,
  step_order INT NOT NULL,
  step_title VARCHAR(150) NOT NULL,
  approver_role_id BIGINT UNSIGNED NOT NULL,
  acted_by BIGINT UNSIGNED NULL,
  action ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  remarks TEXT NULL,
  acted_at DATETIME NULL,
  CONSTRAINT fk_as_inst FOREIGN KEY (instance_id) REFERENCES approval_instances(id) ON DELETE CASCADE,
  CONSTRAINT fk_as_role FOREIGN KEY (approver_role_id) REFERENCES roles(id),
  CONSTRAINT fk_as_user FOREIGN KEY (acted_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  module_key VARCHAR(60) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NULL,
  action VARCHAR(80) NOT NULL,
  summary VARCHAR(500) NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(64) NULL,
  source ENUM('web', 'mobile', 'api') NOT NULL DEFAULT 'web',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_comp_mod (company_id, module_key, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS security_policies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  policy_key VARCHAR(80) NOT NULL,
  label VARCHAR(150) NOT NULL,
  description VARCHAR(300) NULL,
  policy_value JSON NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sec_pol (company_id, policy_key),
  CONSTRAINT fk_sp_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS backup_jobs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  job_type ENUM('database', 'document', 'configuration', 'offsite_replication') NOT NULL,
  status ENUM('healthy', 'running', 'completed', 'failed') NOT NULL DEFAULT 'completed',
  file_path VARCHAR(500) NULL,
  size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  started_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  CONSTRAINT fk_bj_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS integrations_config (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  provider_key VARCHAR(60) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  category VARCHAR(60) NOT NULL,
  status ENUM('connected', 'disconnected', 'error') NOT NULL DEFAULT 'disconnected',
  config_json JSON NULL,
  last_sync_at DATETIME NULL,
  UNIQUE KEY uq_int_prov (company_id, provider_key),
  CONSTRAINT fk_ic_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Projects & Planning
CREATE TABLE IF NOT EXISTS projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  branch_id BIGINT UNSIGNED NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  client_name VARCHAR(200) NOT NULL,
  location VARCHAR(200) NULL,
  contract_value DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  budget_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  spent_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  progress_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status ENUM('planning', 'active', 'on_hold', 'completed') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_proj_code (company_id, code),
  CONSTRAINT fk_proj_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_proj_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_sites (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(180) NOT NULL,
  location VARCHAR(250) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  site_incharge_id BIGINT UNSIGNED NULL,
  UNIQUE KEY uq_site_code (project_id, code),
  CONSTRAINT fk_site_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_site_user FOREIGN KEY (site_incharge_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_team_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  project_role VARCHAR(100) NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ptm (project_id, user_id),
  CONSTRAINT fk_ptm_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ptm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wbs_nodes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  parent_id BIGINT UNSIGNED NULL,
  wbs_code VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  budget_allocated DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_wbs_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_wbs_parent FOREIGN KEY (parent_id) REFERENCES wbs_nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  wbs_node_id BIGINT UNSIGNED NULL,
  activity_code VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  unit VARCHAR(30) NOT NULL DEFAULT 'Units',
  boq_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  actual_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  planned_start DATE NOT NULL,
  planned_end DATE NOT NULL,
  actual_start DATE NULL,
  actual_end DATE NULL,
  progress_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  assigned_user_id BIGINT UNSIGNED NULL,
  status ENUM('not_started', 'in_progress', 'delayed', 'completed') NOT NULL DEFAULT 'not_started',
  CONSTRAINT fk_act_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_act_wbs FOREIGN KEY (wbs_node_id) REFERENCES wbs_nodes(id) ON DELETE SET NULL,
  CONSTRAINT fk_act_user FOREIGN KEY (assigned_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_dependencies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  predecessor_id BIGINT UNSIGNED NOT NULL,
  successor_id BIGINT UNSIGNED NOT NULL,
  dependency_type ENUM('FS', 'SS', 'FF', 'SF') NOT NULL DEFAULT 'FS',
  lag_days INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_dep_pred FOREIGN KEY (predecessor_id) REFERENCES project_activities(id) ON DELETE CASCADE,
  CONSTRAINT fk_dep_succ FOREIGN KEY (successor_id) REFERENCES project_activities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_milestones (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(200) NOT NULL,
  target_date DATE NOT NULL,
  actual_date DATE NULL,
  risk_level ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'low',
  status ENUM('pending', 'on_track', 'at_risk', 'achieved', 'delayed') NOT NULL DEFAULT 'on_track',
  CONSTRAINT fk_ms_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_baselines (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  baseline_name VARCHAR(150) NOT NULL,
  snapshot_json JSON NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bl_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Sales & Billing (RA Bills & Receivables)
CREATE TABLE IF NOT EXISTS ra_bills (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  bill_no VARCHAR(60) NOT NULL,
  work_portion VARCHAR(250) NOT NULL,
  bill_date DATE NOT NULL,
  submitted_date DATE NULL,
  due_date DATE NULL,
  bill_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  retention_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  security_deposit DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  gst_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  cheque_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  received_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  balance_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('draft', 'submitted', 'certified', 'partially_paid', 'paid') NOT NULL DEFAULT 'draft',
  remarks TEXT NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ra_bill_no (company_id, bill_no),
  INDEX idx_ra_proj_status (company_id, project_id, status),
  CONSTRAINT fk_ra_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_ra_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ra_site FOREIGN KEY (site_id) REFERENCES project_sites(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ra_bill_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ra_bill_id BIGINT UNSIGNED NOT NULL,
  payment_date DATE NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  mode VARCHAR(40) NOT NULL DEFAULT 'NEFT',
  reference_no VARCHAR(100) NULL,
  remarks VARCHAR(300) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rabp_bill FOREIGN KEY (ra_bill_id) REFERENCES ra_bills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Inventory Master & Vendors
CREATE TABLE IF NOT EXISTS material_categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  UNIQUE KEY uq_mc_code (company_id, code),
  CONSTRAINT fk_mc_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS units_of_measure (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS materials (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  uom_id BIGINT UNSIGNED NOT NULL,
  item_code VARCHAR(60) NOT NULL,
  qr_code VARCHAR(100) NOT NULL,
  name VARCHAR(200) NOT NULL,
  specification VARCHAR(300) NULL,
  min_stock_level DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  standard_rate DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mat_code (company_id, item_code),
  UNIQUE KEY uq_mat_qr (qr_code),
  CONSTRAINT fk_mat_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_mat_cat FOREIGN KEY (category_id) REFERENCES material_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_mat_uom FOREIGN KEY (uom_id) REFERENCES units_of_measure(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_locations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  site_id BIGINT UNSIGNED NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(180) NOT NULL,
  location_type ENUM('warehouse', 'site_store') NOT NULL DEFAULT 'site_store',
  UNIQUE KEY uq_loc_code (company_id, code),
  CONSTRAINT fk_loc_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_loc_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  CONSTRAINT fk_loc_site FOREIGN KEY (site_id) REFERENCES project_sites(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_stock (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  material_id BIGINT UNSIGNED NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  qty_on_hand DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  condition_status ENUM('good', 'damaged', 'quarantine') NOT NULL DEFAULT 'good',
  avg_unit_cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_stock_mat_loc (material_id, location_id, condition_status),
  CONSTRAINT fk_is_mat FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE,
  CONSTRAINT fk_is_loc FOREIGN KEY (location_id) REFERENCES inventory_locations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_ledger (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  txn_type ENUM('IN_GRN', 'OUT_ISSUE', 'OUT_TRANSFER', 'IN_TRANSFER', 'IN_RETURN', 'ADJUSTMENT') NOT NULL,
  ref_type VARCHAR(40) NOT NULL,
  ref_id BIGINT UNSIGNED NOT NULL,
  ref_code VARCHAR(60) NULL,
  qty_delta DECIMAL(14,4) NOT NULL,
  balance_after DECIMAL(14,4) NOT NULL,
  unit_cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sl_mat_loc (material_id, location_id, created_at),
  CONSTRAINT fk_sl_mat FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE,
  CONSTRAINT fk_sl_loc FOREIGN KEY (location_id) REFERENCES inventory_locations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vendors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  vendor_code VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(100) NULL,
  gstin VARCHAR(30) NULL,
  pan VARCHAR(20) NULL,
  contact_person VARCHAR(120) NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  address TEXT NULL,
  rating DECIMAL(3,2) NOT NULL DEFAULT 4.20,
  outstanding_balance DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'blacklisted', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vend_code (company_id, vendor_code),
  CONSTRAINT fk_vend_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Purchase Workflow
CREATE TABLE IF NOT EXISTS purchase_requisitions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  pr_no VARCHAR(60) NOT NULL,
  requested_by BIGINT UNSIGNED NOT NULL,
  required_date DATE NOT NULL,
  priority ENUM('normal', 'urgent', 'critical') NOT NULL DEFAULT 'normal',
  status ENUM('draft', 'pending_approval', 'approved', 'rfq_created', 'rejected') NOT NULL DEFAULT 'pending_approval',
  remarks TEXT NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pr_no (company_id, pr_no),
  CONSTRAINT fk_pr_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pr_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pr_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  requested_qty DECIMAL(14,4) NOT NULL,
  estimated_rate DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  remarks VARCHAR(255) NULL,
  CONSTRAINT fk_pri_pr FOREIGN KEY (pr_id) REFERENCES purchase_requisitions(id) ON DELETE CASCADE,
  CONSTRAINT fk_pri_mat FOREIGN KEY (material_id) REFERENCES materials(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rfqs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  pr_id BIGINT UNSIGNED NULL,
  rfq_no VARCHAR(60) NOT NULL,
  issue_date DATE NOT NULL,
  closing_date DATE NOT NULL,
  status ENUM('open', 'evaluated', 'closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rfq_no (company_id, rfq_no),
  CONSTRAINT fk_rfq_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_rfq_pr FOREIGN KEY (pr_id) REFERENCES purchase_requisitions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rfq_vendors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rfq_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_rfq_v (rfq_id, vendor_id),
  CONSTRAINT fk_rfqv_rfq FOREIGN KEY (rfq_id) REFERENCES rfqs(id) ON DELETE CASCADE,
  CONSTRAINT fk_rfqv_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vendor_quotations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  rfq_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  quotation_no VARCHAR(60) NOT NULL,
  quote_date DATE NOT NULL,
  valid_until DATE NULL,
  delivery_days INT NOT NULL DEFAULT 7,
  total_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  quality_score DECIMAL(5,2) NOT NULL DEFAULT 85.00,
  qap_tpi_score DECIMAL(5,2) NOT NULL DEFAULT 85.00,
  composite_score DECIMAL(5,2) NOT NULL DEFAULT 85.00,
  status ENUM('submitted', 'shortlisted', 'selected', 'rejected') NOT NULL DEFAULT 'submitted',
  UNIQUE KEY uq_qt_no (company_id, quotation_no),
  CONSTRAINT fk_vq_rfq FOREIGN KEY (rfq_id) REFERENCES rfqs(id) ON DELETE CASCADE,
  CONSTRAINT fk_vq_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  rfq_id BIGINT UNSIGNED NULL,
  po_no VARCHAR(60) NOT NULL,
  po_date DATE NOT NULL,
  expected_delivery_date DATE NOT NULL,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  gst_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  payment_terms VARCHAR(200) NULL,
  status ENUM('draft', 'pending_approval', 'approved', 'partially_received', 'completed', 'cancelled') NOT NULL DEFAULT 'pending_approval',
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_po_no (company_id, po_no),
  INDEX idx_po_proj_stat (company_id, project_id, status),
  CONSTRAINT fk_po_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_po_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_po_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS po_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  po_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  ordered_qty DECIMAL(14,4) NOT NULL,
  received_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  unit_rate DECIMAL(14,2) NOT NULL,
  gst_pct DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  line_total DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_poi_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_poi_mat FOREIGN KEY (material_id) REFERENCES materials(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qap_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  po_id BIGINT UNSIGNED NOT NULL,
  qap_no VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  status ENUM('pending', 'submitted', 'approved', 'rejected') NOT NULL DEFAULT 'submitted',
  remarks TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_qap_no (company_id, qap_no),
  CONSTRAINT fk_qap_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tpi_inspections (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  po_id BIGINT UNSIGNED NOT NULL,
  tpi_no VARCHAR(60) NOT NULL,
  agency_name VARCHAR(150) NOT NULL,
  inspection_date DATE NOT NULL,
  inspector_name VARCHAR(120) NULL,
  result ENUM('pending', 'passed', 'conditional', 'failed') NOT NULL DEFAULT 'pending',
  remarks TEXT NULL,
  UNIQUE KEY uq_tpi_no (company_id, tpi_no),
  CONSTRAINT fk_tpi_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grns (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  po_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  grn_no VARCHAR(60) NOT NULL,
  challan_no VARCHAR(80) NULL,
  received_date DATE NOT NULL,
  received_by BIGINT UNSIGNED NULL,
  status ENUM('draft', 'confirmed') NOT NULL DEFAULT 'draft',
  remarks TEXT NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_grn_no (company_id, grn_no),
  CONSTRAINT fk_grn_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id),
  CONSTRAINT fk_grn_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_grn_loc FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grn_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grn_id BIGINT UNSIGNED NOT NULL,
  po_item_id BIGINT UNSIGNED NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  received_qty DECIMAL(14,4) NOT NULL,
  accepted_qty DECIMAL(14,4) NOT NULL,
  rejected_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  condition_status ENUM('good', 'damaged', 'quarantine') NOT NULL DEFAULT 'good',
  CONSTRAINT fk_grni_grn FOREIGN KEY (grn_id) REFERENCES grns(id) ON DELETE CASCADE,
  CONSTRAINT fk_grni_mat FOREIGN KEY (material_id) REFERENCES materials(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  po_id BIGINT UNSIGNED NULL,
  grn_id BIGINT UNSIGNED NULL,
  invoice_no VARCHAR(80) NOT NULL,
  invoice_date DATE NOT NULL,
  due_date DATE NOT NULL,
  subtotal DECIMAL(18,2) NOT NULL,
  gst_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(18,2) NOT NULL,
  paid_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('unpaid', 'partially_paid', 'paid', 'overdue') NOT NULL DEFAULT 'unpaid',
  UNIQUE KEY uq_pi_no (company_id, invoice_no),
  CONSTRAINT fk_pi_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_returns (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  grn_id BIGINT UNSIGNED NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  return_no VARCHAR(60) NOT NULL,
  return_date DATE NOT NULL,
  total_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  reason VARCHAR(300) NOT NULL,
  status ENUM('draft', 'approved', 'settled') NOT NULL DEFAULT 'approved',
  UNIQUE KEY uq_pret_no (company_id, return_no),
  CONSTRAINT fk_pret_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vendor_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NOT NULL,
  invoice_id BIGINT UNSIGNED NULL,
  payment_date DATE NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  mode VARCHAR(40) NOT NULL DEFAULT 'RTGS',
  reference_no VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vp_vend FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT fk_vp_inv FOREIGN KEY (invoice_id) REFERENCES purchase_invoices(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Inventory Transfers, Issues, Verifications
CREATE TABLE IF NOT EXISTS material_transfers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  transfer_no VARCHAR(60) NOT NULL,
  from_location_id BIGINT UNSIGNED NOT NULL,
  to_location_id BIGINT UNSIGNED NOT NULL,
  transfer_date DATE NOT NULL,
  status ENUM('requested', 'in_transit', 'completed', 'cancelled') NOT NULL DEFAULT 'completed',
  requested_by BIGINT UNSIGNED NULL,
  remarks VARCHAR(300) NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_trf_no (company_id, transfer_no),
  CONSTRAINT fk_trf_from FOREIGN KEY (from_location_id) REFERENCES inventory_locations(id),
  CONSTRAINT fk_trf_to FOREIGN KEY (to_location_id) REFERENCES inventory_locations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS material_transfer_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transfer_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  qty DECIMAL(14,4) NOT NULL,
  CONSTRAINT fk_trfi_trf FOREIGN KEY (transfer_id) REFERENCES material_transfers(id) ON DELETE CASCADE,
  CONSTRAINT fk_trfi_mat FOREIGN KEY (material_id) REFERENCES materials(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS material_issues (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  issue_no VARCHAR(60) NOT NULL,
  issued_to VARCHAR(150) NOT NULL,
  issue_date DATE NOT NULL,
  purpose VARCHAR(250) NULL,
  status ENUM('issued', 'partially_returned', 'returned') NOT NULL DEFAULT 'issued',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_iss_no (company_id, issue_no),
  CONSTRAINT fk_mi_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_mi_loc FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS material_issue_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  issue_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  qty DECIMAL(14,4) NOT NULL,
  returned_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  CONSTRAINT fk_mii_iss FOREIGN KEY (issue_id) REFERENCES material_issues(id) ON DELETE CASCADE,
  CONSTRAINT fk_mii_mat FOREIGN KEY (material_id) REFERENCES materials(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_verifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  verification_no VARCHAR(60) NOT NULL,
  verified_date DATE NOT NULL,
  verified_by BIGINT UNSIGNED NULL,
  status ENUM('open', 'reconciled') NOT NULL DEFAULT 'reconciled',
  notes TEXT NULL,
  UNIQUE KEY uq_sv_no (company_id, verification_no),
  CONSTRAINT fk_sv_loc FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tendering
CREATE TABLE IF NOT EXISTS tenders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  tender_no VARCHAR(60) NOT NULL,
  title VARCHAR(250) NOT NULL,
  authority VARCHAR(200) NOT NULL,
  category VARCHAR(100) NOT NULL,
  location VARCHAR(150) NULL,
  estimated_value DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  emd_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  bid_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  submission_deadline DATE NOT NULL,
  win_probability_pct DECIMAL(5,2) NOT NULL DEFAULT 50.00,
  current_rank VARCHAR(10) NULL,
  status ENUM('identified', 'evaluating', 'submitted', 'won', 'lost', 'cancelled') NOT NULL DEFAULT 'evaluating',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tnd_no (company_id, tender_no),
  CONSTRAINT fk_tnd_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tender_prebid_queries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tender_id BIGINT UNSIGNED NOT NULL,
  query_no VARCHAR(40) NOT NULL,
  clause_ref VARCHAR(80) NULL,
  question TEXT NOT NULL,
  authority_reply TEXT NULL,
  due_date DATE NULL,
  status ENUM('draft', 'submitted', 'answered', 'closed') NOT NULL DEFAULT 'submitted',
  CONSTRAINT fk_tpq_tnd FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tender_evaluations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tender_id BIGINT UNSIGNED NOT NULL,
  stage ENUM('technical', 'commercial') NOT NULL,
  competitor_name VARCHAR(200) NOT NULL,
  quoted_amount DECIMAL(18,2) NULL,
  rank_position VARCHAR(10) NULL,
  is_qualified TINYINT(1) NOT NULL DEFAULT 1,
  score DECIMAL(5,2) NULL,
  remarks VARCHAR(300) NULL,
  CONSTRAINT fk_te_tnd FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Machinery & Fleet
CREATE TABLE IF NOT EXISTS machinery_assets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  site_id BIGINT UNSIGNED NULL,
  asset_code VARCHAR(40) NOT NULL,
  qr_code VARCHAR(100) NOT NULL,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(100) NOT NULL,
  registration_no VARCHAR(80) NULL,
  make_model VARCHAR(120) NULL,
  fuel_type VARCHAR(40) NOT NULL DEFAULT 'Diesel',
  standard_avg_per_hr DECIMAL(8,2) NOT NULL DEFAULT 8.50,
  current_hours DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'idle', 'maintenance', 'retired') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mac_code (company_id, asset_code),
  UNIQUE KEY uq_mac_qr (qr_code),
  CONSTRAINT fk_mac_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_mac_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS machinery_readings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  reading_date DATE NOT NULL,
  opening_reading DECIMAL(12,2) NOT NULL,
  closing_reading DECIMAL(12,2) NOT NULL,
  hours_worked DECIMAL(10,2) NOT NULL,
  recorded_by BIGINT UNSIGNED NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mr_asset FOREIGN KEY (asset_id) REFERENCES machinery_assets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS machinery_fuel_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  log_date DATE NOT NULL,
  fuel_liters DECIMAL(10,2) NOT NULL,
  cost_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  meter_reading DECIMAL(12,2) NOT NULL,
  computed_avg DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  is_anomaly TINYINT(1) NOT NULL DEFAULT 0,
  recorded_by BIGINT UNSIGNED NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mfl_asset FOREIGN KEY (asset_id) REFERENCES machinery_assets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS machinery_maintenance (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_id BIGINT UNSIGNED NOT NULL,
  maintenance_type ENUM('preventive', 'breakdown') NOT NULL DEFAULT 'preventive',
  scheduled_date DATE NOT NULL,
  completed_date DATE NULL,
  next_due_hours DECIMAL(12,2) NULL,
  cost_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('scheduled', 'in_progress', 'completed', 'overdue') NOT NULL DEFAULT 'scheduled',
  notes TEXT NULL,
  CONSTRAINT fk_mm_asset FOREIGN KEY (asset_id) REFERENCES machinery_assets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Finance & Banking (Banks, BG, LC, Cash Flow)
CREATE TABLE IF NOT EXISTS bank_accounts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  bank_name VARCHAR(150) NOT NULL,
  branch_name VARCHAR(150) NULL,
  account_no_masked VARCHAR(40) NOT NULL,
  ifsc_code VARCHAR(20) NULL,
  sanctioned_limit DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  utilized_limit DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  current_balance DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  CONSTRAINT fk_ba_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bank_guarantees (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  bank_account_id BIGINT UNSIGNED NOT NULL,
  bg_no VARCHAR(80) NOT NULL,
  bg_type ENUM('performance', 'advance', 'bid_bond', 'retention') NOT NULL DEFAULT 'performance',
  beneficiary VARCHAR(200) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  margin_money_pct DECIMAL(5,2) NOT NULL DEFAULT 15.00,
  margin_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  commission_pct DECIMAL(5,2) NOT NULL DEFAULT 1.50,
  issue_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  claim_expiry_date DATE NULL,
  status ENUM('draft', 'active', 'expiring_soon', 'renewed', 'released', 'expired') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bg_no (company_id, bg_no),
  INDEX idx_bg_exp (company_id, expiry_date, status),
  CONSTRAINT fk_bg_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_bg_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_bg_bank FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS letters_of_credit (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  vendor_id BIGINT UNSIGNED NULL,
  bank_account_id BIGINT UNSIGNED NOT NULL,
  lc_no VARCHAR(80) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  margin_money_pct DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  issue_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  status ENUM('draft', 'active', 'utilized', 'expired', 'closed') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_lc_no (company_id, lc_no),
  CONSTRAINT fk_lc_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_lc_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_lc_bank FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cash_flow_forecasts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  month_label VARCHAR(40) NOT NULL,
  sort_order INT NOT NULL DEFAULT 1,
  expected_receipts DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  planned_payments DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  opening_cash DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  projected_closing_cash DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT fk_cff_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. DPR, Labour, Quality Control & Subcontractors
CREATE TABLE IF NOT EXISTS dpr_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  dpr_no VARCHAR(60) NOT NULL,
  report_date DATE NOT NULL,
  weather ENUM('clear', 'cloudy', 'rain', 'heavy_rain') NOT NULL DEFAULT 'clear',
  engineer_id BIGINT UNSIGNED NULL,
  supervisor_id BIGINT UNSIGNED NULL,
  work_summary TEXT NOT NULL,
  boq_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  prev_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  today_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  total_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  balance_qty DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  labour_count INT NOT NULL DEFAULT 0,
  machinery_hours DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  hindrance_notes TEXT NULL,
  tomorrow_plan TEXT NULL,
  engineer_remarks TEXT NULL,
  supervisor_remarks TEXT NULL,
  budget_estimated DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  actual_cost DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('draft', 'submitted', 'approved', 'rejected') NOT NULL DEFAULT 'submitted',
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dpr_no (company_id, dpr_no),
  CONSTRAINT fk_dpr_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_dpr_proj FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dpr_site_issues (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  dpr_id BIGINT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
  description TEXT NULL,
  status ENUM('open', 'in_progress', 'resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dsi_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  site_id BIGINT UNSIGNED NULL,
  emp_code VARCHAR(40) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  trade_role VARCHAR(100) NOT NULL,
  daily_wage DECIMAL(10,2) NOT NULL DEFAULT 650.00,
  phone VARCHAR(30) NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_emp_code (company_id, emp_code),
  CONSTRAINT fk_emp_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS labour_attendance (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  employee_id BIGINT UNSIGNED NOT NULL,
  attendance_date DATE NOT NULL,
  status ENUM('present', 'half_day', 'absent') NOT NULL DEFAULT 'present',
  working_hours DECIMAL(5,2) NOT NULL DEFAULT 8.00,
  overtime_hours DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  recorded_by BIGINT UNSIGNED NULL,
  UNIQUE KEY uq_att_emp_date (employee_id, attendance_date),
  CONSTRAINT fk_la_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_la_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qc_inspections (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  qc_no VARCHAR(60) NOT NULL,
  work_item VARCHAR(200) NOT NULL,
  inspection_date DATE NOT NULL,
  stage VARCHAR(80) NOT NULL,
  result ENUM('pending', 'passed', 'failed', 'conditional') NOT NULL DEFAULT 'pending',
  inspector_name VARCHAR(120) NULL,
  UNIQUE KEY uq_qc_no (company_id, qc_no),
  CONSTRAINT fk_qc_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qc_test_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  test_code VARCHAR(60) NOT NULL,
  test_name VARCHAR(180) NOT NULL,
  sample_ref VARCHAR(100) NULL,
  standard_spec VARCHAR(120) NULL,
  observed_value VARCHAR(120) NULL,
  test_date DATE NOT NULL,
  passed TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_qtr_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ncr_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  ncr_no VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  severity ENUM('minor', 'major', 'critical') NOT NULL DEFAULT 'major',
  root_cause TEXT NULL,
  corrective_action TEXT NULL,
  status ENUM('open', 'in_progress', 'closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ncr_no (company_id, ncr_no),
  CONSTRAINT fk_ncr_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcontractors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  trade VARCHAR(120) NOT NULL,
  gstin VARCHAR(30) NULL,
  pan VARCHAR(20) NULL,
  phone VARCHAR(30) NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_sub_code (company_id, code),
  CONSTRAINT fk_sub_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcontractor_allocations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subcontractor_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  work_description VARCHAR(250) NOT NULL,
  contract_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  progress_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'completed', 'on_hold') NOT NULL DEFAULT 'active',
  CONSTRAINT fk_sa_sub FOREIGN KEY (subcontractor_id) REFERENCES subcontractors(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcontractor_bills (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subcontractor_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  bill_no VARCHAR(60) NOT NULL,
  bill_date DATE NOT NULL,
  gross_amount DECIMAL(18,2) NOT NULL,
  retention_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  tds_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  net_payable DECIMAL(18,2) NOT NULL,
  paid_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('pending', 'approved', 'paid') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_sb_sub FOREIGN KEY (subcontractor_id) REFERENCES subcontractors(id) ON DELETE CASCADE,
  CONSTRAINT fk_sb_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Documents, Notifications, AI Anomalies & Mobile Sync
CREATE TABLE IF NOT EXISTS documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  module_key VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NULL,
  entity_id BIGINT UNSIGNED NULL,
  category VARCHAR(100) NOT NULL,
  title VARCHAR(250) NOT NULL,
  current_version INT NOT NULL DEFAULT 1,
  status ENUM('active', 'archived', 'pending_review') NOT NULL DEFAULT 'active',
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS document_versions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id BIGINT UNSIGNED NOT NULL,
  version_no INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  storage_path VARCHAR(500) NOT NULL,
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dv_doc FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  module_key VARCHAR(60) NOT NULL,
  priority ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  channel_in_app TINYINT(1) NOT NULL DEFAULT 1,
  channel_email TINYINT(1) NOT NULL DEFAULT 0,
  channel_push TINYINT(1) NOT NULL DEFAULT 1,
  link_route VARCHAR(250) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_not_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fcm_device_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  platform ENUM('android', 'ios', 'web') NOT NULL DEFAULT 'android',
  fcm_token VARCHAR(512) NOT NULL UNIQUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_fcm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_anomaly_alerts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  module_key VARCHAR(60) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'high',
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  entity_ref VARCHAR(120) NULL,
  status ENUM('open', 'acknowledged', 'resolved') NOT NULL DEFAULT 'open',
  detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aaa_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mobile_sync_queue (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  client_mutation_id CHAR(36) NOT NULL UNIQUE,
  entity_type VARCHAR(60) NOT NULL,
  payload_json JSON NOT NULL,
  status ENUM('processed', 'failed') NOT NULL DEFAULT 'processed',
  server_entity_id BIGINT UNSIGNED NULL,
  error_message VARCHAR(500) NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msq_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
