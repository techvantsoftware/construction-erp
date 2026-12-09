-- Techvant Construction ERP - Expansion Migration (MB, Work Orders, Expenses/Vouchers, HR/Leaves/Holidays, 12x7 RBAC)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Extend permissions enum to all 7 actions (view, create, edit, delete, approve, reject, export)
ALTER TABLE permissions
  MODIFY COLUMN action_key ENUM('view', 'create', 'edit', 'delete', 'approve', 'reject', 'export') NOT NULL;

-- Measurement Book (MB)
CREATE TABLE IF NOT EXISTS measurement_books (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  subcontractor_id BIGINT UNSIGNED NULL,
  mb_no VARCHAR(60) NOT NULL,
  title VARCHAR(250) NOT NULL,
  measurement_date DATE NOT NULL,
  total_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  status ENUM('draft', 'submitted', 'approved', 'rejected') NOT NULL DEFAULT 'draft',
  recorded_by BIGINT UNSIGNED NULL,
  approved_by BIGINT UNSIGNED NULL,
  deleted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mb_no (company_id, mb_no),
  CONSTRAINT fk_mb_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_mb_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_mb_sub FOREIGN KEY (subcontractor_id) REFERENCES subcontractors(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mb_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mb_id BIGINT UNSIGNED NOT NULL,
  item_code VARCHAR(40) NULL,
  description VARCHAR(250) NOT NULL,
  unit VARCHAR(30) NOT NULL DEFAULT 'RMT',
  length_val DECIMAL(12,3) NOT NULL DEFAULT 1.000,
  breadth_val DECIMAL(12,3) NOT NULL DEFAULT 1.000,
  depth_val DECIMAL(12,3) NOT NULL DEFAULT 1.000,
  qty DECIMAL(14,4) NOT NULL,
  rate DECIMAL(14,2) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  CONSTRAINT fk_mbi_mb FOREIGN KEY (mb_id) REFERENCES measurement_books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Work Orders
CREATE TABLE IF NOT EXISTS work_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  subcontractor_id BIGINT UNSIGNED NOT NULL,
  wo_no VARCHAR(60) NOT NULL,
  title VARCHAR(250) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  contract_value DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  billed_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  progress_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status ENUM('draft', 'pending_approval', 'approved', 'in_progress', 'completed', 'rejected') NOT NULL DEFAULT 'pending_approval',
  created_by BIGINT UNSIGNED NULL,
  deleted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wo_no (company_id, wo_no),
  CONSTRAINT fk_wo_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_wo_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_wo_sub FOREIGN KEY (subcontractor_id) REFERENCES subcontractors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Accounts, Project Expenses & Payment Vouchers
CREATE TABLE IF NOT EXISTS expenses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  expense_no VARCHAR(60) NOT NULL,
  category ENUM('project', 'purchase', 'labour', 'machinery', 'site_petty', 'office') NOT NULL DEFAULT 'project',
  expense_date DATE NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  payment_mode ENUM('cash', 'bank_transfer', 'upi', 'cheque') NOT NULL DEFAULT 'bank_transfer',
  vendor_or_payee VARCHAR(180) NOT NULL,
  description TEXT NULL,
  receipt_doc_id BIGINT UNSIGNED NULL,
  status ENUM('pending', 'approved', 'paid', 'rejected') NOT NULL DEFAULT 'pending',
  recorded_by BIGINT UNSIGNED NULL,
  client_mutation_id CHAR(36) NULL UNIQUE,
  deleted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_exp_no (company_id, expense_no),
  INDEX idx_exp_proj (company_id, project_id, expense_date),
  CONSTRAINT fk_exp_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_exp_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_vouchers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  bank_account_id BIGINT UNSIGNED NULL,
  voucher_no VARCHAR(60) NOT NULL,
  voucher_type ENUM('payment', 'receipt', 'contra') NOT NULL DEFAULT 'payment',
  voucher_date DATE NOT NULL,
  party_name VARCHAR(200) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  mode VARCHAR(40) NOT NULL DEFAULT 'NEFT',
  reference_no VARCHAR(100) NULL,
  narration TEXT NULL,
  status ENUM('draft', 'posted', 'cancelled') NOT NULL DEFAULT 'posted',
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pv_no (company_id, voucher_no),
  CONSTRAINT fk_pv_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Employee & HR Management (Departments, Designations, Punch In/Out, Leave Requests, Holidays)
CREATE TABLE IF NOT EXISTS departments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(30) NOT NULL,
  UNIQUE KEY uq_dept (company_id, code),
  CONSTRAINT fk_dept_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS designations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  level_rank INT NOT NULL DEFAULT 1,
  CONSTRAINT fk_desig_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employee_punch_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  punch_date DATE NOT NULL,
  punch_in_at DATETIME NOT NULL,
  punch_out_at DATETIME NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  notes VARCHAR(250) NULL,
  UNIQUE KEY uq_punch_day (user_id, punch_date),
  CONSTRAINT fk_epl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leave_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  leave_type ENUM('casual', 'sick', 'earned', 'unpaid') NOT NULL DEFAULT 'casual',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  approved_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lr_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS holidays (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  holiday_date DATE NOT NULL,
  name VARCHAR(150) NOT NULL,
  is_optional TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_hol_date (company_id, holiday_date),
  CONSTRAINT fk_hol_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
