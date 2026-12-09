import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, KpiCard, PageHeader, SimpleBarChart, StatusBadge } from '../../components/shared/UiPrimitives';

export const FinancePage: React.FC<{ view: 'dashboard' | 'banks' | 'bg' | 'bg_create' | 'lc' | 'creditors' | 'cashflow' | 'reports' }> = ({ view }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['finance-dash'], queryFn: async () => (await api.get('/finance/dashboard')).data.data });
  const { data: creditors = [] } = useQuery({ queryKey: ['finance-creditors'], enabled: view === 'creditors', queryFn: async () => (await api.get('/finance/creditors')).data.data });
  const { data: projects = [] } = useQuery({ queryKey: ['projects-list'], enabled: view === 'bg_create', queryFn: async () => (await api.get('/projects')).data.data });

  const [bgForm, setBgForm] = useState({ project_id: '', bank_account_id: '1', bg_no: `BG-${String(Date.now()).slice(-6)}`, bg_type: 'performance', beneficiary: '', amount: '', margin_money_pct: '15', issue_date: new Date().toISOString().slice(0, 10), expiry_date: '' });
  const bgMut = useMutation({
    mutationFn: () => api.post('/finance/bg', { ...bgForm, project_id: Number(bgForm.project_id), bank_account_id: Number(bgForm.bank_account_id), amount: Number(bgForm.amount), margin_money_pct: Number(bgForm.margin_money_pct) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-dash'] });
      navigate('/finance/bg');
    },
  });

  if (view === 'bg_create') {
    const marginPreview = (Number(bgForm.amount || 0) * Number(bgForm.margin_money_pct || 0)) / 100;
    return (
      <div className="space-y-5 max-w-3xl">
        <PageHeader title="Create Bank Guarantee" subtitle="Margin money and commission calculated automatically" />
        <div className="bg-white border border-slate-200 rounded-xl p-6 grid sm:grid-cols-2 gap-4">
          <select value={bgForm.project_id} onChange={(e) => setBgForm({ ...bgForm, project_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
            <option value="">Select Project</option>
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
          <input placeholder="BG Number" value={bgForm.bg_no} onChange={(e) => setBgForm({ ...bgForm, bg_no: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Beneficiary" value={bgForm.beneficiary} onChange={(e) => setBgForm({ ...bgForm, beneficiary: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
          <input type="number" placeholder="BG Amount (₹)" value={bgForm.amount} onChange={(e) => setBgForm({ ...bgForm, amount: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Margin Money (%)" value={bgForm.margin_money_pct} onChange={(e) => setBgForm({ ...bgForm, margin_money_pct: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={bgForm.issue_date} onChange={(e) => setBgForm({ ...bgForm, issue_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={bgForm.expiry_date} onChange={(e) => setBgForm({ ...bgForm, expiry_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 text-xs text-slate-700">
            Computed Margin Blocked: <strong>{formatINR(marginPreview)}</strong>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button onClick={() => navigate('/finance/bg')} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
            <button onClick={() => bgMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Save Bank Guarantee</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'banks') {
    return (
      <div className="space-y-4">
        <PageHeader title="Bank Accounts & Limit Utilization" />
        <DataTable
          columns={[
            { key: 'bank_name', header: 'Bank' },
            { key: 'branch_name', header: 'Branch' },
            { key: 'account_no_masked', header: 'Account' },
            { key: 'sanctioned_limit', header: 'Sanctioned Limit', align: 'right', render: (r) => formatINR(r.sanctioned_limit) },
            { key: 'utilized_limit', header: 'Utilized', align: 'right', render: (r) => formatINR(r.utilized_limit) },
            { key: 'current_balance', header: 'Cash Balance', align: 'right', render: (r) => formatINR(r.current_balance) },
          ]}
          data={data?.banks || []}
        />
      </div>
    );
  }

  if (view === 'bg') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Bank Guarantees Register"
          actions={
            <button onClick={() => navigate('/finance/bg/create')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Create BG
            </button>
          }
        />
        <DataTable
          columns={[
            { key: 'bg_no', header: 'BG Number' },
            { key: 'project_code', header: 'Project' },
            { key: 'bank_name', header: 'Bank' },
            { key: 'beneficiary', header: 'Beneficiary' },
            { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
            { key: 'margin_amount', header: 'Margin', align: 'right', render: (r) => formatINR(r.margin_amount) },
            { key: 'expiry_date', header: 'Expiry', render: (r) => String(r.expiry_date).slice(0, 10) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.bgs || []}
        />
      </div>
    );
  }

  if (view === 'lc') {
    return (
      <div className="space-y-4">
        <PageHeader title="Letters of Credit (LC)" />
        <DataTable
          columns={[
            { key: 'lc_no', header: 'LC Number' },
            { key: 'project_code', header: 'Project' },
            { key: 'bank_name', header: 'Bank' },
            { key: 'vendor_name', header: 'Beneficiary / Vendor' },
            { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
            { key: 'expiry_date', header: 'Expiry', render: (r) => String(r.expiry_date).slice(0, 10) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.lcs || []}
        />
      </div>
    );
  }

  if (view === 'creditors') {
    return (
      <div className="space-y-4">
        <PageHeader title="Creditors & Vendor Payables" />
        <DataTable
          columns={[
            { key: 'vendor_code', header: 'Code' },
            { key: 'name', header: 'Vendor' },
            { key: 'gstin', header: 'GSTIN' },
            { key: 'outstanding_balance', header: 'Outstanding', align: 'right', render: (r) => formatINR(r.outstanding_balance) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={creditors}
        />
      </div>
    );
  }

  if (view === 'cashflow') {
    return (
      <div className="space-y-5">
        <PageHeader title="Cash Flow Forecast" />
        <SimpleBarChart
          title="Projected Closing Cash by Month"
          items={(data?.cashFlow || []).map((c: any) => ({
            label: c.month_label,
            value: Number(c.projected_closing_cash),
            formatted: formatINR(c.projected_closing_cash),
            color: 'bg-blue-600',
          }))}
        />
        <DataTable
          columns={[
            { key: 'month_label', header: 'Month' },
            { key: 'opening_cash', header: 'Opening Cash', align: 'right', render: (r) => formatINR(r.opening_cash) },
            { key: 'expected_receipts', header: 'Expected Receipts', align: 'right', render: (r) => formatINR(r.expected_receipts) },
            { key: 'planned_payments', header: 'Planned Payments', align: 'right', render: (r) => formatINR(r.planned_payments) },
            { key: 'projected_closing_cash', header: 'Projected Closing', align: 'right', render: (r) => formatINR(r.projected_closing_cash) },
          ]}
          data={data?.cashFlow || []}
        />
      </div>
    );
  }

  if (view === 'reports') {
    const reports = ['BG Summary', 'LC Summary', 'Bank-wise Exposure', 'Creditor Ageing', 'Commission Report', 'Margin Money Report', 'Cash Flow Forecast', 'GST Summary'];
    return (
      <div className="space-y-4">
        <PageHeader title="Finance Reports" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((r) => (
            <div key={r} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="font-semibold text-slate-900">{r}</div>
              <div className="flex gap-2">
                <a href="/api/v1/finance/reports/export?format=xlsx" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium">
                  <Download className="w-3.5 h-3.5" /> Excel
                </a>
                <a href="/api/v1/finance/reports/export?format=pdf" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium">
                  <Download className="w-3.5 h-3.5" /> PDF
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const k = data?.kpis || {};
  return (
    <div className="space-y-5">
      <PageHeader title="Finance & Treasury Dashboard" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="BG Exposure" value={formatINR(k.bgExposure)} onClick={() => navigate('/finance/bg')} />
        <KpiCard title="LC Exposure" value={formatINR(k.lcExposure)} onClick={() => navigate('/finance/lc')} />
        <KpiCard title="Margin Blocked" value={formatINR(k.marginBlocked)} accent="amber" />
        <KpiCard title="Bank Cash Balance" value={formatINR(k.totalCash)} accent="green" onClick={() => navigate('/finance/banks')} />
      </div>
      <DataTable
        columns={[
          { key: 'bg_no', header: 'BG Number' },
          { key: 'project_code', header: 'Project' },
          { key: 'bank_name', header: 'Bank' },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
          { key: 'expiry_date', header: 'Expiry', render: (r) => String(r.expiry_date).slice(0, 10) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={data?.bgs || []}
      />
    </div>
  );
};
