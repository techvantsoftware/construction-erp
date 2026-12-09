import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Clock } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, FormModal, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const MeasurementBookPage: React.FC = () => {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_id: '1', mb_no: `MB-2026-${String(Date.now()).slice(-3)}`, title: '', measurement_date: new Date().toISOString().slice(0, 10), description: '', unit: 'CUM', length_val: '10', breadth_val: '1.2', depth_val: '1.5', rate: '520' });

  const { data: rows = [] } = useQuery({ queryKey: ['mb-list'], queryFn: async () => (await api.get('/mb')).data.data });

  const createMut = useMutation({
    mutationFn: () => api.post('/mb', {
      project_id: Number(form.project_id),
      mb_no: form.mb_no,
      title: form.title,
      measurement_date: form.measurement_date,
      items: [{ description: form.description || form.title, unit: form.unit, length_val: Number(form.length_val), breadth_val: Number(form.breadth_val), depth_val: Number(form.depth_val), rate: Number(form.rate) }],
    }),
    onSuccess: () => { setOpen(false); qc.invalidateQueries({ queryKey: ['mb-list'] }); },
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'approved' | 'rejected' }) => api.post(`/mb/${id}/decision`, { decision }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mb-list'] }),
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Measurement Book (MB)"
        subtitle="Item-wise & contractor-wise site measurement records with L×B×D computation"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium"><Plus className="w-4 h-4" /> New MB Entry</button>}
      />
      <DataTable
        columns={[
          { key: 'mb_no', header: 'MB No.' },
          { key: 'project_code', header: 'Project' },
          { key: 'subcontractor_name', header: 'Subcontractor' },
          { key: 'title', header: 'Measurement Scope' },
          { key: 'measurement_date', header: 'Date', render: (r) => String(r.measurement_date).slice(0, 10) },
          { key: 'total_amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.total_amount) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'actions',
            header: 'Action',
            render: (r) => r.status === 'submitted' ? (
              <div className="flex gap-1.5">
                <button onClick={() => decideMut.mutate({ id: r.id, decision: 'approved' })} className="text-xs px-2 py-1 rounded bg-emerald-600 text-white">Approve</button>
                <button onClick={() => decideMut.mutate({ id: r.id, decision: 'rejected' })} className="text-xs px-2 py-1 rounded bg-rose-600 text-white">Reject</button>
              </div>
            ) : '-',
          },
        ]}
        data={rows}
      />
      <FormModal open={open} title="Record Measurement Book Entry" onClose={() => setOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <input placeholder="MB No." value={form.mb_no} onChange={(e) => setForm({ ...form, mb_no: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={form.measurement_date} onChange={(e) => setForm({ ...form, measurement_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Measurement Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
          <input type="number" placeholder="Length" value={form.length_val} onChange={(e) => setForm({ ...form, length_val: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Breadth" value={form.breadth_val} onChange={(e) => setForm({ ...form, breadth_val: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Depth" value={form.depth_val} onChange={(e) => setForm({ ...form, depth_val: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Unit Rate (₹)" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => createMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Save MB</button>
        </div>
      </FormModal>
    </div>
  );
};

export const WorkOrdersPage: React.FC = () => {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_id: '1', subcontractor_id: '1', wo_no: `WO-2026-${String(Date.now()).slice(-3)}`, title: '', start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10), contract_value: '' });
  const { data: rows = [] } = useQuery({ queryKey: ['wo-list'], queryFn: async () => (await api.get('/work-orders')).data.data });

  const createMut = useMutation({
    mutationFn: () => api.post('/work-orders', { ...form, project_id: Number(form.project_id), subcontractor_id: Number(form.subcontractor_id), contract_value: Number(form.contract_value) }),
    onSuccess: () => { setOpen(false); qc.invalidateQueries({ queryKey: ['wo-list'] }); },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Work Order Management"
        subtitle="Subcontractor work order issuance, approval, progress & billing"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium"><Plus className="w-4 h-4" /> Create Work Order</button>}
      />
      <DataTable
        columns={[
          { key: 'wo_no', header: 'WO No.' },
          { key: 'project_code', header: 'Project' },
          { key: 'subcontractor_name', header: 'Contractor' },
          { key: 'title', header: 'Scope' },
          { key: 'contract_value', header: 'Contract Value', align: 'right', render: (r) => formatINR(r.contract_value) },
          { key: 'billed_amount', header: 'Billed', align: 'right', render: (r) => formatINR(r.billed_amount) },
          { key: 'progress_pct', header: 'Progress %', align: 'right' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={rows}
      />
      <FormModal open={open} title="Create Work Order" onClose={() => setOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <input placeholder="WO No." value={form.wo_no} onChange={(e) => setForm({ ...form, wo_no: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Contract Value (₹)" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Work Scope Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
          <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => createMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Create WO</button>
        </div>
      </FormModal>
    </div>
  );
};

export const AccountsExpensesPage: React.FC = () => {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_id: '1', category: 'project', expense_date: new Date().toISOString().slice(0, 10), amount: '', payment_mode: 'bank_transfer', vendor_or_payee: '', description: '' });
  const { data } = useQuery({ queryKey: ['expenses-all'], queryFn: async () => (await api.get('/expenses')).data.data });

  const createMut = useMutation({
    mutationFn: () => api.post('/expenses', { ...form, project_id: Number(form.project_id), amount: Number(form.amount) }),
    onSuccess: () => { setOpen(false); qc.invalidateQueries({ queryKey: ['expenses-all'] }); },
  });

  const expenses = data?.expenses || [];
  const vouchers = data?.vouchers || [];
  const totalExp = expenses.reduce((s: number, e: any) => s + Number(e.amount || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Accounts, Project Expenses & Payment Vouchers"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium"><Plus className="w-4 h-4" /> Record Expense</button>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KpiCard title="Recorded Expenses" value={formatINR(totalExp)} />
        <KpiCard title="Expense Entries" value={expenses.length} />
        <KpiCard title="Payment Vouchers" value={vouchers.length} accent="green" />
      </div>
      <DataTable
        columns={[
          { key: 'expense_no', header: 'Expense No.' },
          { key: 'project_code', header: 'Project' },
          { key: 'category', header: 'Category' },
          { key: 'vendor_or_payee', header: 'Payee' },
          { key: 'expense_date', header: 'Date', render: (r) => String(r.expense_date).slice(0, 10) },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={expenses}
      />
      <DataTable
        columns={[
          { key: 'voucher_no', header: 'Voucher No.' },
          { key: 'voucher_type', header: 'Type' },
          { key: 'party_name', header: 'Party' },
          { key: 'bank_name', header: 'Bank' },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={vouchers}
      />
      <FormModal open={open} title="Record Project / Site Expense" onClose={() => setOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
            {['project', 'purchase', 'labour', 'machinery', 'site_petty', 'office'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Payee / Vendor *" value={form.vendor_or_payee} onChange={(e) => setForm({ ...form, vendor_or_payee: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => createMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Save Expense</button>
        </div>
      </FormModal>
    </div>
  );
};

export const HrManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leave_type: 'casual', start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10), reason: '' });
  const { data } = useQuery({ queryKey: ['hr-overview'], queryFn: async () => (await api.get('/hr/overview')).data.data });

  const punchMut = useMutation({
    mutationFn: () => api.post('/hr/punch', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr-overview'] }),
  });
  const leaveMut = useMutation({
    mutationFn: () => api.post('/hr/leaves', leaveForm),
    onSuccess: () => { setLeaveOpen(false); qc.invalidateQueries({ queryKey: ['hr-overview'] }); },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employee & HR Management"
        subtitle="Departments, Punch In/Out, Leave Requests & Holiday Calendar"
        actions={
          <>
            <button onClick={() => punchMut.mutate()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border bg-white text-sm font-medium">
              <Clock className="w-4 h-4 text-emerald-600" /> Punch In / Out
            </button>
            <button onClick={() => setLeaveOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Apply Leave
            </button>
          </>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Departments" value={data?.departments?.length ?? 0} />
        <KpiCard title="Designations" value={data?.designations?.length ?? 0} />
        <KpiCard title="Leave Requests" value={data?.leaves?.length ?? 0} accent="amber" />
        <KpiCard title="Holidays" value={data?.holidays?.length ?? 0} accent="green" />
      </div>
      <DataTable
        columns={[
          { key: 'full_name', header: 'Employee' },
          { key: 'punch_date', header: 'Date', render: (r) => String(r.punch_date).slice(0, 10) },
          { key: 'punch_in_at', header: 'Punch In', render: (r) => String(r.punch_in_at).slice(11, 19) },
          { key: 'punch_out_at', header: 'Punch Out', render: (r) => (r.punch_out_at ? String(r.punch_out_at).slice(11, 19) : 'Active') },
        ]}
        data={data?.punches || []}
      />
      <DataTable
        columns={[
          { key: 'full_name', header: 'Employee' },
          { key: 'leave_type', header: 'Leave Type' },
          { key: 'start_date', header: 'From', render: (r) => String(r.start_date).slice(0, 10) },
          { key: 'end_date', header: 'To', render: (r) => String(r.end_date).slice(0, 10) },
          { key: 'reason', header: 'Reason' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={data?.leaves || []}
      />
      <FormModal open={leaveOpen} title="Submit Leave Request" onClose={() => setLeaveOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2">
            {['casual', 'sick', 'earned', 'unpaid'].map((t) => <option key={t} value={t}>{t} leave</option>)}
          </select>
          <input type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <textarea placeholder="Reason *" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setLeaveOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => leaveMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Submit</button>
        </div>
      </FormModal>
    </div>
  );
};
