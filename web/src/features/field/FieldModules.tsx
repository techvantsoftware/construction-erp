import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

// 1. DPR Module
export const DprPage: React.FC<{ view: 'register' | 'create' | 'issues' }> = ({ view }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: dprs = [] } = useQuery({ queryKey: ['dprs'], enabled: view === 'register', queryFn: async () => (await api.get('/dpr')).data.data });
  const { data: issues = [] } = useQuery({ queryKey: ['dpr-issues'], enabled: view === 'issues', queryFn: async () => (await api.get('/dpr/issues')).data.data });
  const { data: projects = [] } = useQuery({ queryKey: ['projects-list'], enabled: view === 'create', queryFn: async () => (await api.get('/projects')).data.data });

  const [form, setForm] = useState({ project_id: '', report_date: new Date().toISOString().slice(0, 10), weather: 'clear', work_summary: '', boq_qty: '1000', prev_qty: '500', today_qty: '50', labour_count: '25', tomorrow_plan: '' });
  const createMut = useMutation({
    mutationFn: () => api.post('/dpr', { ...form, project_id: Number(form.project_id), boq_qty: Number(form.boq_qty), prev_qty: Number(form.prev_qty), today_qty: Number(form.today_qty), labour_count: Number(form.labour_count) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dprs'] });
      navigate('/dpr');
    },
  });

  if (view === 'create') {
    const total = Number(form.prev_qty || 0) + Number(form.today_qty || 0);
    const balance = Math.max(0, Number(form.boq_qty || 0) - total);
    return (
      <div className="space-y-5 max-w-3xl">
        <PageHeader title="Create Daily Progress Report (DPR)" />
        <div className="bg-white border border-slate-200 rounded-xl p-6 grid sm:grid-cols-2 gap-4">
          <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
            <option value="">Select Project *</option>
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
          <input type="date" value={form.report_date} onChange={(e) => setForm({ ...form, report_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <textarea placeholder="Work Done Today *" value={form.work_summary} onChange={(e) => setForm({ ...form, work_summary: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" rows={3} />
          <input type="number" placeholder="BOQ Qty" value={form.boq_qty} onChange={(e) => setForm({ ...form, boq_qty: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Previous Qty" value={form.prev_qty} onChange={(e) => setForm({ ...form, prev_qty: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Today's Qty" value={form.today_qty} onChange={(e) => setForm({ ...form, today_qty: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Labour Headcount" value={form.labour_count} onChange={(e) => setForm({ ...form, labour_count: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 text-xs flex gap-6">
            <span>Total Cumulative Qty: <strong>{total}</strong></span>
            <span>Balance Qty: <strong>{balance}</strong></span>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button onClick={() => navigate('/dpr')} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
            <button onClick={() => createMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Submit DPR</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'issues') {
    return (
      <div className="space-y-4">
        <PageHeader title="Site Issues Register" />
        <DataTable
          columns={[
            { key: 'project_code', header: 'Project' },
            { key: 'title', header: 'Issue' },
            { key: 'severity', header: 'Severity', render: (r) => <StatusBadge status={r.severity} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={issues}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daily Progress Reports (DPR)"
        actions={
          <button onClick={() => navigate('/dpr/create')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
            <Plus className="w-4 h-4" /> New DPR
          </button>
        }
      />
      <DataTable
        columns={[
          { key: 'dpr_no', header: 'DPR No.' },
          { key: 'project_code', header: 'Project' },
          { key: 'report_date', header: 'Date', render: (r) => String(r.report_date).slice(0, 10) },
          { key: 'work_summary', header: 'Work Summary' },
          { key: 'today_qty', header: 'Today Qty', align: 'right' },
          { key: 'labour_count', header: 'Labour', align: 'right' },
          { key: 'weather', header: 'Weather' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={dprs}
      />
    </div>
  );
};

// 2. Project Planning Module
export const ProjectPlanningPage: React.FC = () => {
  const { data } = useQuery({ queryKey: ['planning-overview'], queryFn: async () => (await api.get('/planning/overview')).data.data });
  return (
    <div className="space-y-5">
      <PageHeader title="Project Planning, WBS & Milestones" subtitle="Work Breakdown Structure, Activity Schedule, and Delay Risk Register" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="WBS Nodes" value={data?.wbs?.length ?? 0} />
        <KpiCard title="Scheduled Activities" value={data?.activities?.length ?? 0} />
        <KpiCard title="Milestones" value={data?.milestones?.length ?? 0} />
        <KpiCard title="At-Risk Milestones" value={(data?.milestones || []).filter((m: any) => m.status === 'at_risk').length} accent="rose" />
      </div>
      <DataTable
        columns={[
          { key: 'project_code', header: 'Project' },
          { key: 'activity_code', header: 'Code' },
          { key: 'name', header: 'Activity' },
          { key: 'boq_qty', header: 'BOQ Qty', align: 'right' },
          { key: 'actual_qty', header: 'Actual Qty', align: 'right' },
          { key: 'progress_pct', header: 'Progress %', align: 'right' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={data?.activities || []}
      />
      <DataTable
        columns={[
          { key: 'project_code', header: 'Project' },
          { key: 'name', header: 'Milestone' },
          { key: 'target_date', header: 'Target Date', render: (r) => String(r.target_date).slice(0, 10) },
          { key: 'risk_level', header: 'Risk', render: (r) => <StatusBadge status={r.risk_level} /> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={data?.milestones || []}
      />
    </div>
  );
};

// 3. Labour Module
export const LabourPage: React.FC<{ view: 'employees' | 'attendance' | 'reports' }> = ({ view }) => {
  const qc = useQueryClient();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data: employees = [] } = useQuery({ queryKey: ['labour-emp'], enabled: view !== 'attendance', queryFn: async () => (await api.get('/labour/employees')).data.data });
  const { data: attData } = useQuery({ queryKey: ['labour-att', date], enabled: view === 'attendance', queryFn: async () => (await api.get('/labour/attendance', { params: { date } })).data.data });

  const [edits, setEdits] = useState<Record<number, string>>({});
  const saveMut = useMutation({
    mutationFn: () => {
      const records = (attData?.records || []).map((r: any) => ({
        employee_id: r.employee_id,
        project_id: r.project_id || 1,
        status: edits[r.employee_id] || r.status || 'present',
        working_hours: (edits[r.employee_id] || r.status) === 'absent' ? 0 : (edits[r.employee_id] || r.status) === 'half_day' ? 4 : 8,
        overtime_hours: Number(r.overtime_hours || 0),
      }));
      return api.post('/labour/attendance', { attendance_date: date, records });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labour-att', date] }),
  });

  if (view === 'attendance') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Daily Site Labour Attendance"
          actions={
            <>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm bg-white" />
              <button onClick={() => saveMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
                Save Attendance
              </button>
            </>
          }
        />
        <DataTable
          columns={[
            { key: 'emp_code', header: 'Code' },
            { key: 'full_name', header: 'Worker Name' },
            { key: 'trade_role', header: 'Trade' },
            {
              key: 'status',
              header: 'Attendance',
              render: (r) => {
                const val = edits[r.employee_id] || r.status;
                return (
                  <div className="flex gap-1.5">
                    {['present', 'half_day', 'absent'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setEdits((p) => ({ ...p, [r.employee_id]: s }))}
                        className={`px-2.5 py-1 rounded text-xs font-medium border ${
                          val === s ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {s.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                );
              },
            },
          ]}
          data={attData?.records || []}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title={view === 'reports' ? 'Labour MIS Reports' : 'Employee & Labour Master'} />
      <DataTable
        columns={[
          { key: 'emp_code', header: 'Code' },
          { key: 'full_name', header: 'Name' },
          { key: 'trade_role', header: 'Trade / Role' },
          { key: 'project_code', header: 'Project' },
          { key: 'daily_wage', header: 'Daily Wage', align: 'right', render: (r) => formatINR(r.daily_wage) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={employees}
      />
    </div>
  );
};

// 4. Quality Control (QC) Module
export const QcPage: React.FC<{ view: 'inspections' | 'tests' | 'ncr' }> = ({ view }) => {
  const { data } = useQuery({ queryKey: ['qc-overview'], queryFn: async () => (await api.get('/qc/overview')).data.data });
  if (view === 'ncr') {
    return (
      <div className="space-y-4">
        <PageHeader title="Non-Conformance Reports (NCR)" />
        <DataTable
          columns={[
            { key: 'ncr_no', header: 'NCR No.' },
            { key: 'project_code', header: 'Project' },
            { key: 'title', header: 'Non-Conformance' },
            { key: 'severity', header: 'Severity', render: (r) => <StatusBadge status={r.severity} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.ncrs || []}
        />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <PageHeader title={view === 'tests' ? 'Lab & Field Test Reports' : 'Quality Control Inspections'} />
      <DataTable
        columns={[
          { key: 'qc_no', header: 'QC Ref' },
          { key: 'project_code', header: 'Project' },
          { key: 'work_item', header: 'Work Item' },
          { key: 'stage', header: 'Stage' },
          { key: 'inspector_name', header: 'Inspector' },
          { key: 'result', header: 'Result', render: (r) => <StatusBadge status={r.result} /> },
        ]}
        data={data?.inspections || []}
      />
    </div>
  );
};

// 5. Subcontractors Module
export const SubcontractorsPage: React.FC = () => {
  const [tab, setTab] = useState<'master' | 'allocations' | 'bills'>('master');
  const { data } = useQuery({ queryKey: ['subcontractors'], queryFn: async () => (await api.get('/subcontractors')).data.data });

  return (
    <div className="space-y-4">
      <PageHeader title="Subcontractor Management" subtitle="Subcontractor Master, Work Allocation, and RA Billing" />
      <div className="flex gap-2">
        {(['master', 'allocations', 'bills'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium capitalize ${
              tab === t ? 'bg-[#1D4ED8] text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'master' && (
        <DataTable
          columns={[
            { key: 'code', header: 'Code' },
            { key: 'name', header: 'Subcontractor' },
            { key: 'trade', header: 'Trade' },
            { key: 'gstin', header: 'GSTIN' },
            { key: 'phone', header: 'Phone' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.master || []}
        />
      )}
      {tab === 'allocations' && (
        <DataTable
          columns={[
            { key: 'subcontractor_name', header: 'Subcontractor' },
            { key: 'project_code', header: 'Project' },
            { key: 'work_description', header: 'Scope' },
            { key: 'contract_amount', header: 'Contract Value', align: 'right', render: (r) => formatINR(r.contract_amount) },
            { key: 'progress_pct', header: 'Progress %', align: 'right' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.allocations || []}
        />
      )}
      {tab === 'bills' && (
        <DataTable
          columns={[
            { key: 'bill_no', header: 'Bill No.' },
            { key: 'subcontractor_name', header: 'Subcontractor' },
            { key: 'project_code', header: 'Project' },
            { key: 'gross_amount', header: 'Gross', align: 'right', render: (r) => formatINR(r.gross_amount) },
            { key: 'net_payable', header: 'Net Payable', align: 'right', render: (r) => formatINR(r.net_payable) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={data?.bills || []}
        />
      )}
    </div>
  );
};
