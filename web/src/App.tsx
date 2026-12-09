import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GlobalFilterProvider } from './context/GlobalFilterContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { NewRaBillPage, RaBillDetailPage, RaBillsRegisterPage, ReceivablesPage, SalesDashboardPage } from './features/sales/SalesModule';
import { PoDetailPage, PurchaseRegisterPage } from './features/purchase/PurchaseModule';
import { InventoryItemDetailPage, InventoryPage } from './features/inventory/InventoryModule';
import { FinancePage } from './features/finance/FinanceModule';
import { TenderDetailPage, TenderingPage } from './features/tendering/TenderingModule';
import { MachineryDetailPage, MachineryPage } from './features/machinery/MachineryModule';
import { DprPage, LabourPage, ProjectPlanningPage, QcPage, SubcontractorsPage } from './features/field/FieldModules';
import { AccountsExpensesPage, HrManagementPage, MeasurementBookPage, WorkOrdersPage } from './features/expansion/ExpansionModules';
import { AiAssistantPage, DocumentsPage, MobileHubPage, NotificationsPage, Project360Page, ReportsHubPage, SettingsPage, SuperAdminPage } from './features/platform/PlatformModules';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading ERP session…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <GlobalFilterProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />

                {/* Sales & Billing */}
                <Route path="sales" element={<SalesDashboardPage />} />
                <Route path="sales/projects" element={<SalesDashboardPage />} />
                <Route path="sales/ra-bills" element={<RaBillsRegisterPage />} />
                <Route path="sales/ra-bills/new" element={<NewRaBillPage />} />
                <Route path="sales/ra-bills/:id" element={<RaBillDetailPage />} />
                <Route path="sales/receivables" element={<ReceivablesPage />} />

                {/* Purchase & Vendors */}
                <Route path="purchase" element={<PurchaseRegisterPage view="hub" />} />
                <Route path="purchase/requisitions" element={<PurchaseRegisterPage view="pr" />} />
                <Route path="purchase/rfq" element={<PurchaseRegisterPage view="rfq" />} />
                <Route path="purchase/quotations" element={<PurchaseRegisterPage view="quotations" />} />
                <Route path="purchase/comparison" element={<PurchaseRegisterPage view="comparison" />} />
                <Route path="purchase/orders" element={<PurchaseRegisterPage view="orders" />} />
                <Route path="purchase/orders/:id" element={<PoDetailPage />} />
                <Route path="purchase/approvals" element={<PurchaseRegisterPage view="approvals" />} />
                <Route path="purchase/qap" element={<PurchaseRegisterPage view="qap" />} />
                <Route path="purchase/grn" element={<PurchaseRegisterPage view="grn" />} />
                <Route path="purchase/supply-tracking" element={<PurchaseRegisterPage view="tracking" />} />
                <Route path="vendors" element={<PurchaseRegisterPage view="vendors" />} />

                {/* Inventory */}
                <Route path="inventory" element={<InventoryPage view="overview" />} />
                <Route path="inventory/items" element={<InventoryPage view="items" />} />
                <Route path="inventory/item/:id" element={<InventoryItemDetailPage />} />
                <Route path="inventory/locations" element={<InventoryPage view="locations" />} />
                <Route path="inventory/transfers" element={<InventoryPage view="transfers" />} />
                <Route path="inventory/issues" element={<InventoryPage view="issues" />} />
                <Route path="inventory/valuation" element={<InventoryPage view="valuation" />} />

                {/* Tendering */}
                <Route path="tendering" element={<TenderingPage view="dashboard" />} />
                <Route path="tendering/tenders" element={<TenderingPage view="tenders" />} />
                <Route path="tendering/tenders/:id" element={<TenderDetailPage />} />
                <Route path="tendering/pre-bid" element={<TenderingPage view="prebid" />} />
                <Route path="tendering/evaluation" element={<TenderingPage view="evaluation" />} />
                <Route path="tendering/history" element={<TenderingPage view="history" />} />

                {/* Machinery */}
                <Route path="machinery" element={<MachineryPage view="overview" />} />
                <Route path="machinery/assets" element={<MachineryPage view="assets" />} />
                <Route path="machinery/assets/:id" element={<MachineryDetailPage />} />
                <Route path="machinery/readings" element={<MachineryPage view="readings" />} />
                <Route path="machinery/fuel" element={<MachineryPage view="fuel" />} />
                <Route path="machinery/maintenance" element={<MachineryPage view="maintenance" />} />
                <Route path="machinery/utilization" element={<MachineryPage view="overview" />} />

                {/* Finance */}
                <Route path="finance" element={<FinancePage view="dashboard" />} />
                <Route path="finance/banks" element={<FinancePage view="banks" />} />
                <Route path="finance/bg" element={<FinancePage view="bg" />} />
                <Route path="finance/bg/create" element={<FinancePage view="bg_create" />} />
                <Route path="finance/lc" element={<FinancePage view="lc" />} />
                <Route path="finance/creditors" element={<FinancePage view="creditors" />} />
                <Route path="finance/cash-flow" element={<FinancePage view="cashflow" />} />
                <Route path="finance/reports" element={<FinancePage view="reports" />} />

                {/* DPR, Planning, Labour, QC, Subcontractors */}
                <Route path="dpr" element={<DprPage view="register" />} />
                <Route path="dpr/create" element={<DprPage view="create" />} />
                <Route path="dpr/site-issues" element={<DprPage view="issues" />} />
                <Route path="project-planning" element={<ProjectPlanningPage />} />
                <Route path="project-planning/schedule" element={<ProjectPlanningPage />} />
                <Route path="project-planning/gantt" element={<ProjectPlanningPage />} />
                <Route path="labour" element={<LabourPage view="employees" />} />
                <Route path="labour/attendance" element={<LabourPage view="attendance" />} />
                <Route path="labour/reports" element={<LabourPage view="reports" />} />
                <Route path="qc" element={<QcPage view="inspections" />} />
                <Route path="qc/tests" element={<QcPage view="tests" />} />
                <Route path="qc/ncr" element={<QcPage view="ncr" />} />
                <Route path="subcontractors" element={<SubcontractorsPage />} />
                <Route path="measurement-books" element={<MeasurementBookPage />} />
                <Route path="work-orders" element={<WorkOrdersPage />} />
                <Route path="expenses" element={<AccountsExpensesPage />} />
                <Route path="hr" element={<HrManagementPage />} />

                {/* Cross-Project & Governance */}
                <Route path="project-360" element={<Project360Page />} />
                <Route path="reports" element={<ReportsHubPage />} />
                <Route path="documents" element={<DocumentsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="ai-assistant" element={<AiAssistantPage />} />
                <Route path="mobile-app" element={<MobileHubPage />} />
                <Route path="settings" element={<SettingsPage section="company" />} />
                <Route path="settings/users" element={<SettingsPage section="users" />} />
                <Route path="settings/roles" element={<SettingsPage section="roles" />} />
                <Route path="settings/approval-matrix" element={<SettingsPage section="approval" />} />
                <Route path="settings/audit-trail" element={<SettingsPage section="audit" />} />
                <Route path="settings/integrations" element={<SettingsPage section="integrations" />} />
                <Route path="settings/security" element={<SettingsPage section="security" />} />
                <Route path="settings/backup" element={<SettingsPage section="backup" />} />
                <Route path="superadmin" element={<SuperAdminPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </GlobalFilterProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
