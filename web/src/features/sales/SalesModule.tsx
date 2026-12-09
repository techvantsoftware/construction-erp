import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, DocDropzone, FilterBar, KpiCard, PageHeader, SimpleBarChart, StatusBadge } from '../../components/shared/UiPrimitives';

export const SalesDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ['sales-dashboard'],
    queryFn: async () => (await api.get('/sales/dashboard')).data.data,
  });
  const s = data?.summary || {};
  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales & Billing Dashboard"
        subtitle="Project-wise RA Bills, certifications, retention, and receivables"
        actions={
          <button onClick={() => navigate('/sales/ra-bills/new')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
            <Plus className="w-4 h-4" /> New RA Bill
          </button>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Total RA Bills" value={s.total_bills ?? 0} />
        <KpiCard title="Total Billed" value={formatINR(s.total_billed)} />
        <KpiCard title="Payment Received" value={formatINR(s.total_received)} accent="green" />
        <KpiCard title="Outstanding Receivables" value={formatINR(s.total_receivable)} accent="amber" />
      </div>
      <DataTable
        columns={[
          { key: 'code', header: 'Project' },
          { key: 'name', header: 'Project Name' },
          { key: 'contract_value', header: 'Contract Value', align: 'right', render: (r) => formatINR(r.contract_value) },
          { key: 'bill_count', header: 'RA Bills', align: 'right' },
          { key: 'billed', header: 'Billed', align: 'right', render: (r) => formatINR(r.billed) },
          { key: 'received', header: 'Received', align: 'right', render: (r) => formatINR(r.received) },
          { key: 'balance', header: 'Balance', align: 'right', render: (r) => formatINR(r.balance) },
        ]}
        data={data?.projectSummary || []}
      />
    </div>
  );
};

export const RaBillsRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const { data: bills = [] } = useQuery({
    queryKey: ['ra-bills', search, status],
    queryFn: async () => (await api.get('/sales/ra-bills', { params: { search, status } })).data.data,
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="RA Bills Register"
        actions={
          <>
            <a href="/api/v1/sales/ra-bills/export?format=xlsx" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium">
              <Download className="w-4 h-4" /> Export Excel
            </a>
            <a href="/api/v1/sales/ra-bills/export?format=pdf" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium">
              <Download className="w-4 h-4" /> Export PDF
            </a>
            <button onClick={() => navigate('/sales/ra-bills/new')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> New RA Bill
            </button>
          </>
        }
      />
      <FilterBar search={search} onSearchChange={setSearch} placeholder="Search RA Bill No., project, work portion…">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="paid">Paid</option>
        </select>
      </FilterBar>
      <DataTable
        onRowClick={(r) => navigate(`/sales/ra-bills/${r.id}`)}
        columns={[
          { key: 'bill_no', header: 'RA Bill No.' },
          { key: 'project_code', header: 'Project' },
          { key: 'work_portion', header: 'Work Portion' },
          { key: 'bill_date', header: 'Bill Date', render: (r) => String(r.bill_date).slice(0, 10) },
          { key: 'bill_amount', header: 'Bill Amount', align: 'right', render: (r) => formatINR(r.bill_amount) },
          { key: 'retention_amount', header: 'Retention', align: 'right', render: (r) => formatINR(r.retention_amount) },
          { key: 'gst_amount', header: 'GST', align: 'right', render: (r) => formatINR(r.gst_amount) },
          { key: 'received_amount', header: 'Received', align: 'right', render: (r) => formatINR(r.received_amount) },
          { key: 'balance_amount', header: 'Balance', align: 'right', render: (r) => formatINR(r.balance_amount) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={bills}
      />
    </div>
  );
};

export const NewRaBillPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: projects = [] } = useQuery({ queryKey: ['projects-list'], queryFn: async () => (await api.get('/projects')).data.data });

  const [form, setForm] = useState({
    project_id: '',
    bill_no: `RA-${String(Date.now()).slice(-3)}`,
    work_portion: '',
    bill_date: new Date().toISOString().slice(0, 10),
    due_date: '',
    bill_amount: '',
    retention_amount: '',
    security_deposit: '0',
    gst_amount: '0',
    remarks: '',
  });

  const mut = useMutation({
    mutationFn: async (status: 'draft' | 'submitted') => {
      return api.post('/sales/ra-bills', {
        ...form,
        project_id: Number(form.project_id),
        bill_amount: Number(form.bill_amount),
        retention_amount: Number(form.retention_amount),
        security_deposit: Number(form.security_deposit || 0),
        gst_amount: Number(form.gst_amount || 0),
        status,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ra-bills'] });
      navigate('/sales/ra-bills');
    },
  });

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="Create New RA Bill" subtitle="Retention amount requires explicit verification before submission" />
      <DocDropzone label="Optional: Upload certified RA Bill PDF for attachment" onFileSelected={(f) => setForm((p) => ({ ...p, remarks: `Attached: ${f.name}` }))} />
      <div className="bg-white border border-slate-200 rounded-xl p-6 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Project *</label>
          <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">Select Project</option>
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">RA Bill No. *</label>
          <input value={form.bill_no} onChange={(e) => setForm({ ...form, bill_no: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Work Portion *</label>
          <input value={form.work_portion} onChange={(e) => setForm({ ...form, work_portion: e.target.value })} placeholder="e.g. Pipeline laying Ch. 4+000 to 5+200" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Bill Date *</label>
          <input type="date" value={form.bill_date} onChange={(e) => setForm({ ...form, bill_date: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Due Date</label>
          <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Gross Bill Amount (₹) *</label>
          <input type="number" value={form.bill_amount} onChange={(e) => setForm({ ...form, bill_amount: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Retention (₹ — Manual Entry Required) *</label>
          <input type="number" value={form.retention_amount} onChange={(e) => setForm({ ...form, retention_amount: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Security Deposit (₹)</label>
          <input type="number" value={form.security_deposit} onChange={(e) => setForm({ ...form, security_deposit: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">GST Amount (₹)</label>
          <input type="number" value={form.gst_amount} onChange={(e) => setForm({ ...form, gst_amount: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => navigate('/sales/ra-bills')} className="px-4 py-2 rounded-lg border border-slate-200 text-sm">Cancel</button>
          <button type="button" onClick={() => mut.mutate('draft')} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium">Save Draft</button>
          <button type="button" onClick={() => mut.mutate('submitted')} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Submit RA Bill</button>
        </div>
      </div>
    </div>
  );
};

export const RaBillDetailPage: React.FC = () => {
  const { id } = useParams();
  const qc = useQueryClient();
  const [payAmt, setPayAmt] = useState('');

  const { data } = useQuery({
    queryKey: ['ra-bill-detail', id],
    queryFn: async () => (await api.get(`/sales/ra-bills/${id}`)).data.data,
  });

  const payMut = useMutation({
    mutationFn: () => api.post(`/sales/ra-bills/${data.bill.id}/payments`, { payment_date: new Date().toISOString().slice(0, 10), amount: Number(payAmt), mode: 'NEFT' }),
    onSuccess: () => {
      setPayAmt('');
      qc.invalidateQueries({ queryKey: ['ra-bill-detail', id] });
    },
  });

  if (!data) return <div className="text-sm text-slate-500">Loading RA Bill…</div>;
  const b = data.bill;

  return (
    <div className="space-y-5">
      <PageHeader title={`RA Bill ${b.bill_no}`} subtitle={`${b.project_code} — ${b.work_portion}`} actions={<StatusBadge status={b.status} />} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Bill Amount" value={formatINR(b.bill_amount)} />
        <KpiCard title="Net Cheque Amount" value={formatINR(b.cheque_amount)} />
        <KpiCard title="Received" value={formatINR(b.received_amount)} accent="green" />
        <KpiCard title="Balance Receivable" value={formatINR(b.balance_amount)} accent="amber" />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">Record Payment Receipt</h3>
        <div className="flex flex-wrap gap-3">
          <input type="number" placeholder="Receipt amount (₹)" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          <button onClick={() => payMut.mutate()} disabled={!payAmt} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50">
            Post Payment
          </button>
        </div>
      </div>

      <DataTable
        columns={[
          { key: 'payment_date', header: 'Date', render: (r) => String(r.payment_date).slice(0, 10) },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
          { key: 'mode', header: 'Mode' },
          { key: 'reference_no', header: 'Reference' },
        ]}
        data={data.payments || []}
      />
    </div>
  );
};

export const ReceivablesPage: React.FC = () => {
  const { data } = useQuery({ queryKey: ['sales-receivables'], queryFn: async () => (await api.get('/sales/receivables')).data.data });
  const b = data?.buckets || {};
  return (
    <div className="space-y-5">
      <PageHeader title="Receivables & Aging" subtitle="Automatic ageing alerts across 0–30, 31–60, 61–90, and 90+ days" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="0-30 Days" value={formatINR(b['0-30'])} accent="green" />
        <KpiCard title="31-60 Days" value={formatINR(b['31-60'])} accent="amber" />
        <KpiCard title="61-90 Days" value={formatINR(b['61-90'])} accent="amber" />
        <KpiCard title="90+ Days Overdue" value={formatINR(b['90+'])} accent="rose" />
      </div>
      <SimpleBarChart
        title="Receivables Aging Distribution"
        items={[
          { label: '0-30 Days', value: Number(b['0-30'] || 0), formatted: formatINR(b['0-30']), color: 'bg-emerald-600' },
          { label: '31-60 Days', value: Number(b['31-60'] || 0), formatted: formatINR(b['31-60']), color: 'bg-amber-500' },
          { label: '61-90 Days', value: Number(b['61-90'] || 0), formatted: formatINR(b['61-90']), color: 'bg-orange-500' },
          { label: '90+ Days', value: Number(b['90+'] || 0), formatted: formatINR(b['90+']), color: 'bg-rose-600' },
        ]}
      />
      <DataTable
        columns={[
          { key: 'bill_no', header: 'RA Bill' },
          { key: 'project_code', header: 'Project' },
          { key: 'balance_amount', header: 'Balance', align: 'right', render: (r) => formatINR(r.balance_amount) },
          { key: 'overdue_days', header: 'Age (Days)', align: 'right' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={data?.receivables || []}
      />
    </div>
  );
};
