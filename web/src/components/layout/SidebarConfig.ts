export interface NavItem {
  label: string;
  path: string;
  moduleKey?: string;
  superAdminOnly?: boolean;
  children?: { label: string; path: string }[];
}

export const SIDEBAR_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', moduleKey: 'dashboard' },
  {
    label: 'Sales & Billing',
    path: '/sales',
    moduleKey: 'sales',
    children: [
      { label: 'Overview', path: '/sales' },
      { label: 'Projects Billing', path: '/sales/projects' },
      { label: 'RA Bills Register', path: '/sales/ra-bills' },
      { label: 'New RA Bill', path: '/sales/ra-bills/new' },
      { label: 'Receivables', path: '/sales/receivables' },
    ],
  },
  {
    label: 'Purchase',
    path: '/purchase',
    moduleKey: 'purchase',
    children: [
      { label: 'Procurement Hub', path: '/purchase' },
      { label: 'Requisitions', path: '/purchase/requisitions' },
      { label: 'RFQs', path: '/purchase/rfq' },
      { label: 'Quotations', path: '/purchase/quotations' },
      { label: 'Comparison', path: '/purchase/comparison' },
      { label: 'Purchase Orders', path: '/purchase/orders' },
      { label: 'Approvals', path: '/purchase/approvals' },
      { label: 'QAP & TPI', path: '/purchase/qap' },
      { label: 'GRN Register', path: '/purchase/grn' },
      { label: 'Supply Tracking', path: '/purchase/supply-tracking' },
      { label: 'Vendors', path: '/vendors' },
    ],
  },
  {
    label: 'Inventory',
    path: '/inventory',
    moduleKey: 'inventory',
    children: [
      { label: 'Overview', path: '/inventory' },
      { label: 'Item Master', path: '/inventory/items' },
      { label: 'Locations', path: '/inventory/locations' },
      { label: 'Transfers', path: '/inventory/transfers' },
      { label: 'Issues & Stock', path: '/inventory/issues' },
      { label: 'Valuation', path: '/inventory/valuation' },
    ],
  },
  {
    label: 'Tendering',
    path: '/tendering',
    moduleKey: 'tendering',
    children: [
      { label: 'Dashboard', path: '/tendering' },
      { label: 'Tender Register', path: '/tendering/tenders' },
      { label: 'Pre-Bid Queries', path: '/tendering/pre-bid' },
      { label: 'Evaluation', path: '/tendering/evaluation' },
      { label: 'History', path: '/tendering/history' },
    ],
  },
  {
    label: 'Machinery',
    path: '/machinery',
    moduleKey: 'machinery',
    children: [
      { label: 'Fleet Overview', path: '/machinery' },
      { label: 'Asset Master', path: '/machinery/assets' },
      { label: 'Daily Readings', path: '/machinery/readings' },
      { label: 'Fuel Logs', path: '/machinery/fuel' },
      { label: 'Maintenance', path: '/machinery/maintenance' },
    ],
  },
  {
    label: 'Finance',
    path: '/finance',
    moduleKey: 'finance',
    children: [
      { label: 'Finance Dashboard', path: '/finance' },
      { label: 'Banks & Limits', path: '/finance/banks' },
      { label: 'Bank Guarantees', path: '/finance/bg' },
      { label: 'Letters of Credit', path: '/finance/lc' },
      { label: 'Creditors & Ageing', path: '/finance/creditors' },
      { label: 'Cash Flow', path: '/finance/cash-flow' },
      { label: 'Reports', path: '/finance/reports' },
    ],
  },
  {
    label: 'DPR',
    path: '/dpr',
    moduleKey: 'dpr',
    children: [
      { label: 'DPR Register', path: '/dpr' },
      { label: 'Create DPR', path: '/dpr/create' },
      { label: 'Site Issues', path: '/dpr/site-issues' },
    ],
  },
  {
    label: 'Project Planning',
    path: '/project-planning',
    moduleKey: 'planning',
    children: [
      { label: 'Planning Dashboard', path: '/project-planning' },
      { label: 'WBS & Schedule', path: '/project-planning/schedule' },
      { label: 'Milestones', path: '/project-planning/gantt' },
    ],
  },
  {
    label: 'Labour',
    path: '/labour',
    moduleKey: 'labour',
    children: [
      { label: 'Employee Master', path: '/labour' },
      { label: 'Daily Attendance', path: '/labour/attendance' },
      { label: 'MIS Reports', path: '/labour/reports' },
    ],
  },
  {
    label: 'Quality Control',
    path: '/qc',
    moduleKey: 'qc',
    children: [
      { label: 'QC Inspections', path: '/qc' },
      { label: 'Test Reports', path: '/qc/tests' },
      { label: 'NCR Register', path: '/qc/ncr' },
    ],
  },
  { label: 'Subcontractors', path: '/subcontractors', moduleKey: 'subcontractors' },
  { label: 'Measurement Book', path: '/measurement-books', moduleKey: 'measurement_book' },
  { label: 'Work Orders', path: '/work-orders', moduleKey: 'work_orders' },
  { label: 'Accounts & Expenses', path: '/expenses', moduleKey: 'expenses' },
  { label: 'HR & Employees', path: '/hr', moduleKey: 'hr' },
  { label: 'Project 360', path: '/project-360' },
  { label: 'Reports', path: '/reports' },
  { label: 'Documents', path: '/documents' },
  { label: 'Notifications', path: '/notifications' },
  { label: 'AI Assistant', path: '/ai-assistant' },
  { label: 'Mobile App', path: '/mobile-app' },
  {
    label: 'Settings',
    path: '/settings',
    children: [
      { label: 'Company & Profile', path: '/settings' },
      { label: 'Users', path: '/settings/users' },
      { label: 'Roles & Permissions', path: '/settings/roles' },
      { label: 'Approval Matrix', path: '/settings/approval-matrix' },
      { label: 'Audit Trail', path: '/settings/audit-trail' },
      { label: 'Integrations', path: '/settings/integrations' },
      { label: 'Security', path: '/settings/security' },
      { label: 'Backup', path: '/settings/backup' },
    ],
  },
  { label: 'Super Admin', path: '/superadmin', superAdminOnly: true },
];
