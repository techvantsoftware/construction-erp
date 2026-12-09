import bcrypt from 'bcryptjs';
import { withTransaction } from '../config/db.js';

const MODULES = [
  'dashboard', 'sales', 'purchase', 'inventory', 'tendering', 'machinery',
  'finance', 'dpr', 'planning', 'labour', 'qc', 'subcontractors',
  'measurement_book', 'work_orders', 'expenses', 'hr',
];
const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'reject', 'export'];

// Exact 12 initial roles requested in Section 7
const ROLE_NAMES = [
  'Super Admin',
  'Company Admin',
  'Project Manager',
  'Project Engineer',
  'Site Engineer',
  'Site Supervisor',
  'Purchase Manager',
  'Store Manager',
  'Accountant',
  'HR Manager',
  'Employee',
  'Viewer',
];

async function seed() {
  await withTransaction(async (conn) => {
    const [existingCompanies] = await conn.query('SELECT id FROM companies LIMIT 1');
    if (existingCompanies.length > 0) {
      console.log('[seed] Database already seeded. Ensuring expansion permissions & roles exist...');
      const companyId = existingCompanies[0].id;
      for (const mod of MODULES) {
        for (const act of ACTIONS) {
          await conn.query('INSERT IGNORE INTO permissions (module_key, action_key) VALUES (?, ?)', [mod, act]);
        }
      }
      for (const rName of ROLE_NAMES) {
        await conn.query(
          'INSERT IGNORE INTO roles (company_id, name, description, is_system) VALUES (?, ?, ?, ?)',
          [rName === 'Super Admin' ? null : companyId, rName, `${rName} role`, rName === 'Super Admin' ? 1 : 0]
        );
      }
      return;
    }

    // 1. Company, Branches, Financial Year
    const [compRes] = await conn.query(
      `INSERT INTO companies (name, legal_name, gstin, pan, cin, address, phone, email, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        'Techvant Infra Pvt. Ltd.',
        'Techvant Infrastructure & Construction Pvt. Ltd.',
        '27AABCT1234F1Z5',
        'AABCT1234F',
        'U45200MH2018PTC312450',
        'Baner Road, Pune, Maharashtra 411045',
        '+91 20 6720 4400',
        'info@techvantinfra.com',
      ]
    );
    const companyId = compRes.insertId;

    const [hqBranch] = await conn.query(
      `INSERT INTO branches (company_id, code, name, city, state, gstin, is_head_office)
       VALUES (?, 'HO-PUN', 'Pune Head Office', 'Pune', 'Maharashtra', '27AABCT1234F1Z5', 1)`,
      [companyId]
    );
    const branchId = hqBranch.insertId;

    await conn.query(
      `INSERT INTO branches (company_id, code, name, city, state, gstin, is_head_office)
       VALUES (?, 'BR-SAN', 'Sangli Regional Office', 'Sangli', 'Maharashtra', '27AABCT1234F1Z5', 0)`,
      [companyId]
    );

    await conn.query(
      `INSERT INTO financial_years (company_id, label, start_date, end_date, is_active)
       VALUES (?, 'FY 2026-27', '2026-04-01', '2027-03-31', 1)`,
      [companyId]
    );

    // 2. Permissions (16 modules x 7 actions) & 12 Roles
    const permIds = [];
    for (const mod of MODULES) {
      for (const act of ACTIONS) {
        const [pRes] = await conn.query(
          'INSERT INTO permissions (module_key, action_key) VALUES (?, ?)',
          [mod, act]
        );
        permIds.push({ id: pRes.insertId, mod, act });
      }
    }

    const roleMap = {};
    for (const rName of ROLE_NAMES) {
      const [rRes] = await conn.query(
        'INSERT INTO roles (company_id, name, description, is_system) VALUES (?, ?, ?, ?)',
        [rName === 'Super Admin' ? null : companyId, rName, `${rName} role`, rName === 'Super Admin' ? 1 : 0]
      );
      roleMap[rName] = rRes.insertId;

      for (const p of permIds) {
        let allowed = 0;
        if (rName === 'Super Admin' || rName === 'Company Admin') allowed = 1;
        else if (rName === 'Viewer') allowed = p.act === 'view' ? 1 : 0;
        else if (rName === 'Project Manager') allowed = p.mod !== 'finance' || p.act === 'view' ? 1 : 0;
        else if (['Project Engineer', 'Site Engineer', 'Site Supervisor'].includes(rName)) {
          allowed = ['dashboard', 'dpr', 'labour', 'qc', 'inventory', 'machinery', 'purchase', 'measurement_book', 'expenses'].includes(p.mod) && !['delete', 'approve', 'reject'].includes(p.act) ? 1 : 0;
        } else if (rName === 'Purchase Manager') {
          allowed = ['dashboard', 'purchase', 'inventory', 'subcontractors', 'work_orders'].includes(p.mod) ? 1 : (p.act === 'view' ? 1 : 0);
        } else if (rName === 'Store Manager') {
          allowed = ['dashboard', 'inventory', 'purchase', 'machinery'].includes(p.mod) && p.act !== 'delete' ? 1 : 0;
        } else if (rName === 'Accountant') {
          allowed = ['dashboard', 'finance', 'sales', 'purchase', 'subcontractors', 'expenses', 'measurement_book'].includes(p.mod) ? 1 : (p.act === 'view' ? 1 : 0);
        } else if (rName === 'HR Manager') {
          allowed = ['dashboard', 'labour', 'hr'].includes(p.mod) ? 1 : (p.act === 'view' ? 1 : 0);
        } else if (rName === 'Employee') {
          allowed = ['dashboard', 'hr', 'dpr'].includes(p.mod) && ['view', 'create'].includes(p.act) ? 1 : 0;
        }
        await conn.query(
          'INSERT INTO role_permissions (role_id, permission_id, allowed) VALUES (?, ?, ?)',
          [rRes.insertId, p.id, allowed]
        );
      }
    }

    // 3. Users
    const demoHash = await bcrypt.hash('demo123', 10);
    const [adminRes] = await conn.query(
      `INSERT INTO users (company_id, branch_id, role_id, full_name, email, phone, password_hash, status)
       VALUES (?, ?, ?, 'Rahul Deshmukh', 'admin@demo.com', '+91 98220 11223', ?, 'active')`,
      [companyId, branchId, roleMap['Company Admin'], demoHash]
    );
    const adminId = adminRes.insertId;

    await conn.query(
      `INSERT INTO users (company_id, branch_id, role_id, full_name, email, phone, password_hash, status)
       VALUES (?, ?, ?, 'Platform Super Admin', 'superadmin@techvant.com', '+91 98220 00001', ?, 'active')`,
      [companyId, branchId, roleMap['Super Admin'], demoHash]
    );

    const [siteSupRes] = await conn.query(
      `INSERT INTO users (company_id, branch_id, role_id, full_name, email, phone, password_hash, status)
       VALUES (?, ?, ?, 'Suresh Patil', 'suresh.patil@demo.com', '+91 98230 55441', ?, 'active')`,
      [companyId, branchId, roleMap['Site Supervisor'], demoHash]
    );
    const siteSupId = siteSupRes.insertId;

    // 4. Projects, Sites & Project-wise User Access
    const [p1] = await conn.query(
      `INSERT INTO projects (company_id, branch_id, code, name, client_name, location, contract_value, budget_amount, spent_amount, start_date, end_date, progress_pct, status)
       VALUES (?, ?, 'VITA-001', 'Vita Water Supply Project', 'Maharashtra Jeevan Pradhikaran', 'Vita, Sangli', 685000000.00, 590000000.00, 365800000.00, '2025-06-01', '2027-03-31', 62.00, 'active')`,
      [companyId, branchId]
    );
    const vitaId = p1.insertId;

    const [p2] = await conn.query(
      `INSERT INTO projects (company_id, branch_id, code, name, client_name, location, contract_value, budget_amount, spent_amount, start_date, end_date, progress_pct, status)
       VALUES (?, ?, 'BEV-002', 'Beverage Plant Civil & Pipeline Works', 'Sahyadri Agro Beverages', 'Satara MIDC', 460000000.00, 410000000.00, 196800000.00, '2025-09-15', '2027-01-30', 48.00, 'active')`,
      [companyId, branchId]
    );
    const bevId = p2.insertId;

    const [p3] = await conn.query(
      `INSERT INTO projects (company_id, branch_id, code, name, client_name, location, contract_value, budget_amount, spent_amount, start_date, end_date, progress_pct, status)
       VALUES (?, ?, 'LC-003', 'Latur Canal Modernization Phase II', 'WRD Maharashtra', 'Latur', 340000000.00, 305000000.00, 94550000.00, '2026-01-10', '2027-11-30', 31.00, 'active')`,
      [companyId, branchId]
    );
    const lcId = p3.insertId;

    await conn.query(
      `INSERT INTO project_team_members (project_id, user_id, project_role) VALUES
       (?, ?, 'Admin'), (?, ?, 'Admin'), (?, ?, 'Admin'), (?, ?, 'Site Supervisor')`,
      [vitaId, adminId, bevId, adminId, lcId, adminId, vitaId, siteSupId]
    );

    const [s1] = await conn.query(
      `INSERT INTO project_sites (project_id, code, name, location, latitude, longitude, site_incharge_id)
       VALUES (?, 'SITE-VITA', 'Vita Site', 'Vita Pump House Sector 2', 17.2725000, 74.5378000, ?)`,
      [vitaId, siteSupId]
    );
    const vitaSiteId = s1.insertId;

    const [s2] = await conn.query(
      `INSERT INTO project_sites (project_id, code, name, location, latitude, longitude, site_incharge_id)
       VALUES (?, 'SITE-BEV', 'Satara MIDC Site', 'Plot B-14 Satara MIDC', 17.6805000, 74.0183000, ?)`,
      [bevId, siteSupId]
    );
    const bevSiteId = s2.insertId;

    // 5. WBS, Activities & Milestones
    const [wbs1] = await conn.query(
      `INSERT INTO wbs_nodes (project_id, wbs_code, title, budget_allocated, sort_order)
       VALUES (?, '1.0', 'DI Pipeline Laying & Jointing', 240000000.00, 1)`,
      [vitaId]
    );
    await conn.query(
      `INSERT INTO project_activities (project_id, wbs_node_id, activity_code, name, unit, boq_qty, actual_qty, planned_start, planned_end, progress_pct, assigned_user_id, status)
       VALUES (?, ?, 'ACT-101', 'DI K9 350mm Trenching & Laying', 'RMT', 12000.0000, 7440.0000, '2025-07-01', '2026-12-31', 62.00, ?, 'in_progress')`,
      [vitaId, wbs1.insertId, siteSupId]
    );
    await conn.query(
      `INSERT INTO project_milestones (project_id, name, target_date, risk_level, status)
       VALUES (?, 'Zone-A Hydrotesting Completion', '2026-12-28', 'high', 'at_risk')`,
      [vitaId]
    );

    // 6. UOMs, Categories, Materials, Locations & Stock
    const [uomBag] = await conn.query("INSERT INTO units_of_measure (code, name) VALUES ('BAG', 'Bags (50 kg)')");
    const [uomRmt] = await conn.query("INSERT INTO units_of_measure (code, name) VALUES ('RMT', 'Running Meter')");
    const [uomMt] = await conn.query("INSERT INTO units_of_measure (code, name) VALUES ('MT', 'Metric Ton')");

    const [catPipe] = await conn.query("INSERT INTO material_categories (company_id, code, name) VALUES (?, 'PIPE', 'DI & HDPE Pipes')", [companyId]);
    const [catCem] = await conn.query("INSERT INTO material_categories (company_id, code, name) VALUES (?, 'CEMENT', 'Cement & Aggregates')", [companyId]);

    const [matPipe] = await conn.query(
      `INSERT INTO materials (company_id, category_id, uom_id, item_code, qr_code, name, specification, min_stock_level, standard_rate)
       VALUES (?, ?, ?, 'INV-1001', 'AST-DI350-VITA', 'DI K9 Pipe 350mm', 'IS 8329 Centrifugally Cast Ductile Iron Pipe', 150.0000, 4850.00)`,
      [companyId, catPipe.insertId, uomRmt.insertId]
    );
    const [matCement] = await conn.query(
      `INSERT INTO materials (company_id, category_id, uom_id, item_code, qr_code, name, specification, min_stock_level, standard_rate)
       VALUES (?, ?, ?, 'INV-1002', 'MAT-OPC53-VITA', 'OPC 53 Grade Cement', 'UltraTech / ACC 50kg Bag', 400.0000, 395.00)`,
      [companyId, catCem.insertId, uomBag.insertId]
    );
    const [matSteel] = await conn.query(
      `INSERT INTO materials (company_id, category_id, uom_id, item_code, qr_code, name, specification, min_stock_level, standard_rate)
       VALUES (?, ?, ?, 'INV-1003', 'MAT-TMT16-VITA', 'TMT Fe-550D 16mm Rebar', 'IS 1786 High Strength Deformed Bar', 12.0000, 62500.00)`,
      [companyId, catCem.insertId, uomMt.insertId]
    );

    const [locVita] = await conn.query(
      `INSERT INTO inventory_locations (company_id, project_id, site_id, code, name, location_type)
       VALUES (?, ?, ?, 'LOC-VITA', 'Vita Site Store', 'site_store')`,
      [companyId, vitaId, vitaSiteId]
    );
    const [locCentral] = await conn.query(
      `INSERT INTO inventory_locations (company_id, project_id, site_id, code, name, location_type)
       VALUES (?, NULL, NULL, 'WH-PUNE', 'Pune Central Warehouse', 'warehouse')`,
      [companyId]
    );

    await conn.query(
      `INSERT INTO inventory_stock (material_id, location_id, qty_on_hand, condition_status, avg_unit_cost) VALUES
       (?, ?, 420.0000, 'good', 4850.00),
       (?, ?, 680.0000, 'good', 395.00),
       (?, ?, 24.5000, 'good', 62500.00),
       (?, ?, 110.0000, 'good', 4850.00)`,
      [matPipe.insertId, locVita.insertId, matCement.insertId, locVita.insertId, matSteel.insertId, locVita.insertId, matPipe.insertId, locCentral.insertId]
    );

    // 7. Vendors & Purchase Orders
    const [v1] = await conn.query(
      `INSERT INTO vendors (company_id, vendor_code, name, category, gstin, pan, contact_person, phone, email, rating, outstanding_balance)
       VALUES (?, 'VND-001', 'Electrosteel Castings Ltd.', 'DI Pipes & Fittings', '27AAACE1234H1Z2', 'AAACE1234H', 'Vikram Joshi', '+91 98110 22334', 'sales@electrosteel.example', 4.65, 4250000.00)`,
      [companyId]
    );
    const [v2] = await conn.query(
      `INSERT INTO vendors (company_id, vendor_code, name, category, gstin, pan, contact_person, phone, email, rating, outstanding_balance)
       VALUES (?, 'VND-002', 'Sahyadri Cement Distributors', 'Cement & Steel', '27AABCS5678L1Z9', 'AABCS5678L', 'Anil Kulkarni', '+91 98231 44556', 'orders@sahyadricement.example', 4.30, 1850000.00)`,
      [companyId]
    );

    const [prRes] = await conn.query(
      `INSERT INTO purchase_requisitions (company_id, project_id, site_id, pr_no, requested_by, required_date, priority, status, remarks)
       VALUES (?, ?, ?, 'PR-2026-088', ?, '2026-12-20', 'urgent', 'approved', 'Urgent requirement for Zone-B pipe laying')`,
      [companyId, vitaId, vitaSiteId, siteSupId]
    );
    await conn.query('INSERT INTO pr_items (pr_id, material_id, requested_qty, estimated_rate) VALUES (?, ?, 500.0000, 395.00)', [prRes.insertId, matCement.insertId]);

    const [rfqRes] = await conn.query(
      `INSERT INTO rfqs (company_id, pr_id, rfq_no, issue_date, closing_date, status)
       VALUES (?, ?, 'RFQ-206', '2026-12-01', '2026-12-15', 'open')`,
      [companyId, prRes.insertId]
    );
    await conn.query('INSERT INTO rfq_vendors (rfq_id, vendor_id) VALUES (?, ?), (?, ?)', [rfqRes.insertId, v1.insertId, rfqRes.insertId, v2.insertId]);
    await conn.query(
      `INSERT INTO vendor_quotations (company_id, rfq_id, vendor_id, quotation_no, quote_date, valid_until, delivery_days, total_amount, quality_score, qap_tpi_score, composite_score, status)
       VALUES (?, ?, ?, 'QT-5501', '2026-12-03', '2026-12-31', 5, 2425000.00, 92.00, 90.00, 91.40, 'selected')`,
      [companyId, rfqRes.insertId, v1.insertId]
    );

    const [poRes] = await conn.query(
      `INSERT INTO purchase_orders (company_id, project_id, site_id, vendor_id, rfq_id, po_no, po_date, expected_delivery_date, subtotal, gst_amount, total_amount, payment_terms, status, created_by)
       VALUES (?, ?, ?, ?, ?, 'PO-1024', '2026-12-02', '2026-12-18', 2425000.00, 436500.00, 2861500.00, '30 Days Credit post GRN', 'pending_approval', ?)`,
      [companyId, vitaId, vitaSiteId, v1.insertId, rfqRes.insertId, adminId]
    );
    await conn.query(
      `INSERT INTO po_items (po_id, material_id, ordered_qty, received_qty, unit_rate, gst_pct, line_total)
       VALUES (?, ?, 500.0000, 0.0000, 4850.00, 18.00, 2861500.00)`,
      [poRes.insertId, matPipe.insertId]
    );

    // 8. RA Bills, Tendering, Machinery, Finance, DPR, QC, Subcontractors
    await conn.query(
      `INSERT INTO ra_bills (company_id, project_id, site_id, bill_no, work_portion, bill_date, submitted_date, due_date, bill_amount, retention_amount, security_deposit, gst_amount, cheque_amount, received_amount, balance_amount, status, created_by) VALUES
       (?, ?, ?, 'RA-017', 'Excavation & Bedding Zone 1', '2026-10-15', '2026-10-18', '2026-11-18', 28500000.00, 1425000.00, 712500.00, 5130000.00, 31492500.00, 31492500.00, 0.00, 'paid', ?),
       (?, ?, ?, 'RA-018', 'DI 350mm Pipeline Laying & Testing', '2026-11-20', '2026-11-22', '2026-12-22', 42000000.00, 2100000.00, 1050000.00, 7560000.00, 46410000.00, 22000000.00, 24410000.00, 'partially_paid', ?),
       (?, ?, ?, 'RA-019', 'Structural Concrete Sump & Pump House', '2026-12-01', '2026-12-04', '2027-01-04', 19500000.00, 975000.00, 487500.00, 3510000.00, 21547500.00, 0.00, 21547500.00, 'submitted', ?)`,
      [companyId, vitaId, vitaSiteId, adminId, companyId, vitaId, vitaSiteId, adminId, companyId, bevId, bevSiteId, adminId]
    );

    const [tndRes] = await conn.query(
      `INSERT INTO tenders (company_id, tender_no, title, authority, category, location, estimated_value, emd_amount, bid_amount, submission_deadline, win_probability_pct, current_rank, status)
       VALUES (?, 'TND-2026-014', 'Kolhapur Regional Water Grid Expansion', 'MJP Maharashtra', 'Water Supply', 'Kolhapur', 540000000.00, 5400000.00, 518000000.00, '2026-12-26', 86.00, 'L3', 'evaluating')`,
      [companyId]
    );
    await conn.query(
      `INSERT INTO tender_prebid_queries (tender_id, query_no, clause_ref, question, due_date, status)
       VALUES (?, 'PBQ-01', 'Clause 14.3 BOQ Pipe', 'Clarify DI K9 flange jointing rate inclusion in item 4.2', '2026-12-16', 'submitted')`,
      [tndRes.insertId]
    );

    const [m1] = await conn.query(
      `INSERT INTO machinery_assets (company_id, project_id, site_id, asset_code, qr_code, name, category, registration_no, make_model, standard_avg_per_hr, current_hours, status)
       VALUES (?, ?, ?, 'SVJ1', 'MAC-SVJ1-VITA', 'JCB 3DX Backhoe Loader', 'Earthmoving', 'MH-10-CR-4411', 'JCB 3DX Xtra', 7.50, 1420.50, 'active')`,
      [companyId, vitaId, vitaSiteId]
    );
    const [m3] = await conn.query(
      `INSERT INTO machinery_assets (company_id, project_id, site_id, asset_code, qr_code, name, category, registration_no, make_model, standard_avg_per_hr, current_hours, status)
       VALUES (?, ?, ?, 'SVJ3', 'MAC-SVJ3-VITA', 'Tata Hitachi EX210 Excavator', 'Excavator', 'MH-10-EX-7789', 'Hitachi ZAXIS 210', 14.00, 2180.00, 'active')`,
      [companyId, vitaId, vitaSiteId]
    );
    await conn.query(
      `INSERT INTO machinery_readings (asset_id, project_id, reading_date, opening_reading, closing_reading, hours_worked, recorded_by)
       VALUES (?, ?, '2026-12-08', 1412.50, 1420.50, 8.00, ?)`,
      [m1.insertId, vitaId, siteSupId]
    );
    await conn.query(
      `INSERT INTO machinery_fuel_logs (asset_id, project_id, log_date, fuel_liters, cost_amount, meter_reading, computed_avg, is_anomaly, recorded_by)
       VALUES (?, ?, '2026-12-08', 140.50, 13066.50, 2180.00, 17.56, 1, ?)`,
      [m3.insertId, vitaId, siteSupId]
    );

    const [icici] = await conn.query(
      `INSERT INTO bank_accounts (company_id, bank_name, branch_name, account_no_masked, ifsc_code, sanctioned_limit, utilized_limit, current_balance)
       VALUES (?, 'ICICI Bank', 'Pune Baner', 'XXXX-4821', 'ICIC0000338', 150000000.00, 62000000.00, 28500000.00)`,
      [companyId]
    );
    await conn.query(
      `INSERT INTO bank_guarantees (company_id, project_id, bank_account_id, bg_no, bg_type, beneficiary, amount, margin_money_pct, margin_amount, commission_pct, issue_date, expiry_date, claim_expiry_date, status)
       VALUES (?, ?, ?, 'BG-123456790', 'performance', 'Maharashtra Jeevan Pradhikaran', 34250000.00, 15.00, 5137500.00, 1.50, '2025-06-10', '2027-01-15', '2027-04-15', 'expiring_soon')`,
      [companyId, vitaId, icici.insertId]
    );
    await conn.query(
      `INSERT INTO letters_of_credit (company_id, project_id, vendor_id, bank_account_id, lc_no, amount, margin_money_pct, issue_date, expiry_date, status)
       VALUES (?, ?, ?, ?, 'LC-2026-409', 42000000.00, 10.00, '2026-10-01', '2027-02-28', 'active')`,
      [companyId, vitaId, v1.insertId, icici.insertId]
    );
    await conn.query(
      `INSERT INTO cash_flow_forecasts (company_id, month_label, sort_order, expected_receipts, planned_payments, opening_cash, projected_closing_cash) VALUES
       (?, 'September', 1, 58000000.00, 52000000.00, 62100000.00, 68100000.00),
       (?, 'October', 2, 64000000.00, 59000000.00, 68100000.00, 73100000.00),
       (?, 'November', 3, 71000000.00, 65000000.00, 73100000.00, 79100000.00),
       (?, 'December', 4, 72000000.00, 69000000.00, 79100000.00, 104400000.00)`,
      [companyId, companyId, companyId, companyId]
    );

    await conn.query(
      `INSERT INTO dpr_reports (company_id, project_id, site_id, dpr_no, report_date, weather, engineer_id, supervisor_id, work_summary, boq_qty, prev_qty, today_qty, total_qty, balance_qty, labour_count, machinery_hours, tomorrow_plan, budget_estimated, actual_cost, status)
       VALUES (?, ?, ?, 'DPR-2026-002', '2026-12-09', 'clear', ?, ?, 'DI K9 350mm pipe laying along Ch. 4+200 to 4+450', 12000.0000, 7190.0000, 250.0000, 7440.0000, 4560.0000, 42, 16.00, 'Continue trenching and valve chamber shuttering', 1450000.00, 1390000.00, 'submitted')`,
      [companyId, vitaId, vitaSiteId, adminId, siteSupId]
    );

    const [emp1] = await conn.query(
      `INSERT INTO employees (company_id, project_id, site_id, emp_code, full_name, trade_role, daily_wage, phone)
       VALUES (?, ?, ?, 'EMP-101', 'Ramesh Shinde', 'Pipe Fitter', 850.00, '+91 97650 10001')`,
      [companyId, vitaId, vitaSiteId]
    );
    await conn.query(
      `INSERT INTO employees (company_id, project_id, site_id, emp_code, full_name, trade_role, daily_wage, phone) VALUES
       (?, ?, ?, 'EMP-102', 'Mahesh Pawar', 'Mason', 750.00, '+91 97650 10002'),
       (?, ?, ?, 'EMP-103', 'Ganesh Jadhav', 'Helper', 550.00, '+91 97650 10003')`,
      [companyId, vitaId, vitaSiteId, companyId, vitaId, vitaSiteId]
    );
    await conn.query(
      `INSERT INTO labour_attendance (project_id, employee_id, attendance_date, status, working_hours, overtime_hours, recorded_by)
       VALUES (?, ?, '2026-12-09', 'present', 8.00, 1.50, ?)`,
      [vitaId, emp1.insertId, siteSupId]
    );

    await conn.query(
      `INSERT INTO qc_inspections (company_id, project_id, qc_no, work_item, inspection_date, stage, result, inspector_name)
       VALUES (?, ?, 'QC-2026-041', 'M25 Pump House Raft Concrete Pour', '2026-12-08', 'Pre-Pour Checklist', 'passed', 'Er. Kavita Kulkarni')`,
      [companyId, vitaId]
    );
    await conn.query(
      `INSERT INTO ncr_reports (company_id, project_id, ncr_no, title, severity, root_cause, corrective_action, status)
       VALUES (?, ?, 'NCR-2026-007', 'Insufficient pipe bedding compaction at Ch. 3+800', 'major', 'Vibratory plate compactor unavailable', 'Re-compacted in 150mm layers and re-tested', 'in_progress')`,
      [companyId, vitaId]
    );

    const [sub1] = await conn.query(
      `INSERT INTO subcontractors (company_id, code, name, trade, gstin, pan, phone)
       VALUES (?, 'SUB-01', 'Shivneri Trenching & Earthworks', 'Excavation & Backfilling', '27AADCS8899K1Z1', 'AADCS8899K', '+91 98500 33112')`,
      [companyId]
    );
    await conn.query(
      `INSERT INTO subcontractor_allocations (subcontractor_id, project_id, work_description, contract_amount, progress_pct, status)
       VALUES (?, ?, 'Zone-B Trenching 6.5 km', 18500000.00, 58.00, 'active')`,
      [sub1.insertId, vitaId]
    );
    await conn.query(
      `INSERT INTO subcontractor_bills (subcontractor_id, project_id, bill_no, bill_date, gross_amount, retention_amount, tds_amount, net_payable, paid_amount, status)
       VALUES (?, ?, 'SB-2026-11', '2026-12-05', 2400000.00, 120000.00, 48000.00, 2232000.00, 0.00, 'pending')`,
      [sub1.insertId, vitaId]
    );

    // 9. Expansion Seed: Measurement Book, Work Orders, Expenses, Payment Vouchers, HR
    const [mbRes] = await conn.query(
      `INSERT INTO measurement_books (company_id, project_id, subcontractor_id, mb_no, title, measurement_date, total_amount, status, recorded_by)
       VALUES (?, ?, ?, 'MB-2026-019', 'Zone-B Trench Excavation Measurement (Ch. 2+000 to 3+500)', '2026-12-06', 1425000.00, 'submitted', ?)`,
      [companyId, vitaId, sub1.insertId, siteSupId]
    );
    await conn.query(
      `INSERT INTO mb_items (mb_id, item_code, description, unit, length_val, breadth_val, depth_val, qty, rate, amount)
       VALUES (?, 'EW-01', 'Hard Murum Trench Excavation 1.2m width', 'CUM', 1500.000, 1.200, 1.500, 2700.0000, 527.78, 1425000.00)`,
      [mbRes.insertId]
    );

    await conn.query(
      `INSERT INTO work_orders (company_id, project_id, subcontractor_id, wo_no, title, start_date, end_date, contract_value, billed_amount, progress_pct, status, created_by)
       VALUES (?, ?, ?, 'WO-2026-011', 'Trenching & Bedding Zone-B (6.5 km)', '2026-10-01', '2027-02-28', 18500000.00, 2400000.00, 58.00, 'in_progress', ?)`,
      [companyId, vitaId, sub1.insertId, adminId]
    );

    await conn.query(
      `INSERT INTO expenses (company_id, project_id, site_id, expense_no, category, expense_date, amount, payment_mode, vendor_or_payee, description, status, recorded_by) VALUES
       (?, ?, ?, 'EXP-2026-101', 'site_petty', '2026-12-08', 18500.00, 'upi', 'Vita Hardware & Tools', 'Site dewatering pump spares and fasteners', 'approved', ?),
       (?, ?, ?, 'EXP-2026-102', 'machinery', '2026-12-09', 42000.00, 'bank_transfer', 'Sangli Diesel Depot', 'Bulk HSD fuel top-up for site generator & JCB', 'pending', ?)`,
      [companyId, vitaId, vitaSiteId, siteSupId, companyId, vitaId, vitaSiteId, siteSupId]
    );

    await conn.query(
      `INSERT INTO payment_vouchers (company_id, project_id, bank_account_id, voucher_no, voucher_type, voucher_date, party_name, amount, mode, reference_no, narration)
       VALUES (?, ?, ?, 'PV-2026-304', 'payment', '2026-12-07', 'Electrosteel Castings Ltd.', 1200000.00, 'RTGS', 'ICICR520261207', 'Advance against PO-1024 DI K9 Pipes')`,
      [companyId, vitaId, icici.insertId]
    );

    await conn.query(
      `INSERT INTO departments (company_id, name, code) VALUES
       (?, 'Project Execution', 'EXEC'), (?, 'Procurement & Stores', 'PROC'), (?, 'Finance & Accounts', 'FIN'), (?, 'Human Resources', 'HR')`,
      [companyId, companyId, companyId, companyId]
    );
    await conn.query(
      `INSERT INTO designations (company_id, title, level_rank) VALUES
       (?, 'Project Manager', 2), (?, 'Site Engineer', 4), (?, 'Site Supervisor', 5), (?, 'Accountant', 3)`,
      [companyId, companyId, companyId, companyId]
    );
    await conn.query(
      `INSERT INTO holidays (company_id, holiday_date, name, is_optional) VALUES
       (?, '2026-01-26', 'Republic Day', 0), (?, '2026-05-01', 'Maharashtra Day', 0), (?, '2026-08-15', 'Independence Day', 0)`,
      [companyId, companyId, companyId]
    );

    // 10. Governance
    await conn.query(
      `INSERT INTO approval_rules (company_id, module_key, rule_name, min_amount, max_amount, approver_role_id, step_order, is_enabled) VALUES
       (?, 'purchase_order', 'PO L1 Project Manager Approval', 0.00, 1000000.00, ?, 1, 1),
       (?, 'purchase_order', 'PO L2 Company Admin Approval', 1000000.01, NULL, ?, 2, 1)`,
      [companyId, roleMap['Project Manager'], companyId, roleMap['Company Admin']]
    );

    await conn.query(
      `INSERT INTO security_policies (company_id, policy_key, label, description, policy_value, is_enabled) VALUES
       (?, 'password_policy', 'Strong Password Policy', 'Minimum 8 chars with mixed case & numbers', '{"minLength":8}', 1),
       (?, 'session_timeout', 'Session Idle Timeout', 'Auto-expire idle sessions after 30 minutes', '{"minutes":30}', 1),
       (?, 'two_factor_auth', '2FA Coverage (Admin + Finance)', 'Require TOTP for privileged financial roles', '{"roles":["Company Admin","Accountant"]}', 1),
       (?, 'audit_logging', 'Immutable Audit Trail', 'Record all create, update, approve, export events', '{}', 1)`,
      [companyId, companyId, companyId, companyId]
    );

    await conn.query(
      `INSERT INTO integrations_config (company_id, provider_key, display_name, category, status, last_sync_at) VALUES
       (?, 'tally', 'Tally ERP Prime 4.1', 'Accounting', 'connected', NOW()),
       (?, 'icici', 'ICICI Bank Corporate API', 'Banking', 'connected', NOW()),
       (?, 'sbi', 'State Bank of India YONO Biz', 'Banking', 'disconnected', NULL),
       (?, 'gst', 'GSTN E-Invoice & GSTR Portal', 'Compliance', 'connected', NOW())`,
      [companyId, companyId, companyId, companyId]
    );

    await conn.query(
      `INSERT INTO notifications (company_id, user_id, module_key, priority, title, message, link_route) VALUES
       (?, ?, 'purchase', 'high', 'PO-1024 Pending Approval', 'Electrosteel Castings PO worth ₹28.62 L awaits final sign-off.', '/purchase/orders/1'),
       (?, ?, 'finance', 'critical', 'BG-123456790 Expiring Soon', 'Performance BG for VITA-001 (₹3.43 Cr) expires on 2027-01-15.', '/finance/bg'),
       (?, ?, 'machinery', 'high', 'Abnormal Fuel Consumption: SVJ3', 'Hitachi EX210 fuel burn +25.4% above baseline.', '/machinery/fuel')`,
      [companyId, adminId, companyId, adminId, companyId, adminId]
    );

    await conn.query(
      `INSERT INTO ai_anomaly_alerts (company_id, project_id, module_key, severity, title, description, entity_ref) VALUES
       (?, ?, 'machinery', 'critical', 'Abnormal Fuel Burn (+25.4%) on SVJ3', 'Machine average reached 17.56 L/hr vs standard 14.00 L/hr.', 'SVJ3'),
       (?, ?, 'planning', 'high', 'Milestone At Risk: Zone-A Hydrotesting', 'Current pipe laying pace indicates 9-day slippage risk.', 'VITA-001')`,
      [companyId, vitaId, companyId, vitaId]
    );

    await conn.query(
      `INSERT INTO backup_jobs (company_id, job_type, status, file_path, size_bytes, started_at, completed_at) VALUES
       (?, 'database', 'completed', '/backups/db-2026-12-09.sql.gz', 48234496, NOW(), NOW()),
       (?, 'document', 'completed', '/backups/docs-2026-12-09.tar.gz', 312475648, NOW(), NOW())`,
      [companyId, companyId]
    );

    console.log('[seed] Seeded Techvant Infra Pvt. Ltd. full 12-role x 7-action ERP data successfully.');
  });
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  });
