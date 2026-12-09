import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, ShieldCheck, Smartphone, Download } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, DocDropzone, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const Project360Page: React.FC = () => {
  const { data: projects = [] } = useQuery({ queryKey: ['projects-list'], queryFn: async () => (await api.get('/projects')).data.data });
  const [selectedId, setSelectedId] = useState<string>('1');
  const { data: p360 } = useQuery({
    queryKey: ['project-360', selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => (await api.get(`/projects/${selectedId}/360`)).data.data,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Project 360° Cockpit"
        actions={
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="border rounded-lg px-3 py-2 text-sm bg-white">
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
        }
      />
      {p360 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard title="Contract Value" value={formatINR(p360.project.contract_value)} />
            <KpiCard title="RA Billed" value={formatINR(p360.raSummary?.billed)} />
            <KpiCard title="Receivables" value={formatINR(p360.raSummary?.balance)} accent="amber" />
            <KpiCard title="BG Exposure" value={formatINR(p360.bgSummary?.exposure)} />
          </div>
          <DataTable
            columns={[
              { key: 'dpr_no', header: 'Recent DPR' },
              { key: 'report_date', header: 'Date', render: (r) => String(r.report_date).slice(0, 10) },
              { key: 'today_qty', header: 'Qty', align: 'right' },
              { key: 'labour_count', header: 'Labour', align: 'right' },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
            data={p360.dprRecent || []}
          />
        </>
      )}
    </div>
  );
};

export const ReportsHubPage: React.FC = () => {
  const categories = [
    { name: 'Sales & Billing', items: ['Project-wise RA Bill Summary', 'Receivables Ageing Report', 'Retention & Security Deposit Ledger'] },
    { name: 'Purchase & Store', items: ['Purchase Order Register', 'Vendor Comparative Analysis', 'Inventory Valuation & Stock Ledger'] },
    { name: 'Finance & Banking', items: ['Bank Guarantee Exposure', 'LC Utilization Report', 'Cash Flow Forecast'] },
    { name: 'Site & Operations', items: ['Monthly DPR Progress', 'Machinery Fuel & Efficiency', 'Labour Attendance MIS'] },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title="Enterprise Reports Center" subtitle="Standardized Excel & PDF MIS reports across all modules" />
      <div className="grid md:grid-cols-2 gap-4">
        {categories.map((cat) => (
          <div key={cat.name} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-semibold text-slate-900">{cat.name}</h3>
            {cat.items.map((rep) => (
              <div key={rep} className="flex items-center justify-between text-sm py-2 border-t border-slate-100">
                <span className="text-slate-700">{rep}</span>
                <div className="flex gap-2">
                  <a href="/api/v1/sales/ra-bills/export?format=xlsx" className="text-xs px-2.5 py-1 border rounded hover:bg-slate-50 inline-flex items-center gap-1">
                    <Download className="w-3 h-3" /> XLSX
                  </a>
                  <a href="/api/v1/finance/reports/export?format=pdf" className="text-xs px-2.5 py-1 border rounded hover:bg-slate-50 inline-flex items-center gap-1">
                    <Download className="w-3 h-3" /> PDF
                  </a>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export const DocumentsPage: React.FC = () => {
  const qc = useQueryClient();
  const { data: docs = [] } = useQuery({ queryKey: ['documents'], queryFn: async () => (await api.get('/documents')).data.data });

  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'Project Digital Folder');
      fd.append('title', file.name);
      return api.post('/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Project Digital Folder & Documents" />
      <DocDropzone onFileSelected={(f) => uploadMut.mutate(f)} />
      <DataTable
        columns={[
          { key: 'title', header: 'Document Title' },
          { key: 'category', header: 'Category' },
          { key: 'project_code', header: 'Project' },
          { key: 'current_version', header: 'Version' },
          { key: 'latest_file', header: 'File' },
          {
            key: 'id',
            header: 'Download',
            render: (r) => (
              <a href={`/api/v1/documents/${r.id}/download`} className="text-xs text-blue-600 font-medium">
                Download
              </a>
            ),
          },
        ]}
        data={docs}
      />
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({ queryKey: ['notifications-all'], queryFn: async () => (await api.get('/notifications')).data.data });
  const readMut = useMutation({
    mutationFn: (id: number) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications-all'] }),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications & Alert Inbox" />
      <DataTable
        columns={[
          { key: 'module_key', header: 'Module' },
          { key: 'priority', header: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
          { key: 'title', header: 'Title' },
          { key: 'message', header: 'Details' },
          {
            key: 'is_read',
            header: 'Action',
            render: (r) =>
              r.is_read ? (
                <span className="text-xs text-slate-400">Read</span>
              ) : (
                <button onClick={() => readMut.mutate(r.id)} className="text-xs text-blue-600 font-medium">
                  Mark Read
                </button>
              ),
          },
        ]}
        data={rows}
      />
    </div>
  );
};

export const AiAssistantPage: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: 'Ask me about pending PO approvals, BG expiry dates, machinery fuel anomalies, or project values.' },
  ]);
  const { data: anomalies = [] } = useQuery({ queryKey: ['ai-anomalies'], queryFn: async () => (await api.get('/ai/anomalies')).data.data });

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setPrompt('');
    const res = await api.post('/ai/chat', { prompt: q });
    setMessages((m) => [...m, { role: 'ai', text: res.data.data.reply }]);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="AI Construction ERP Assistant" subtitle="Live MySQL-grounded queries & anomaly intelligence" />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-[460px]">
          <div className="flex-1 overflow-y-auto space-y-3 mb-3">
            {messages.map((m, i) => (
              <div key={i} className={`p-3 rounded-xl text-sm max-w-[85%] ${m.role === 'user' ? 'ml-auto bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-800'}`}>
                {m.text}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask(prompt)}
              placeholder="Ask e.g. Which POs are pending approval?"
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />
            <button onClick={() => ask(prompt)} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-1">
              <Send className="w-4 h-4" /> Ask
            </button>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Detected Anomalies</h3>
          {anomalies.map((a: any) => (
            <div key={a.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="flex justify-between items-center gap-2">
                <span className="text-xs font-semibold text-slate-800">{a.title}</span>
                <StatusBadge status={a.severity} />
              </div>
              <p className="text-xs text-slate-500 mt-1">{a.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const MobileHubPage: React.FC = () => (
  <div className="space-y-5">
    <PageHeader title="Flutter Site Mobile App Control Hub" subtitle="Connected via centralized REST API (/api/v1/mobile/sync) & Firebase Cloud Messaging" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <KpiCard title="Mobile Platform" value="Flutter + Dart" />
      <KpiCard title="Offline Storage" value="SQLite Sync" accent="green" />
      <KpiCard title="Push Alerts" value="FCM Enabled" />
      <KpiCard title="Geotagged Media" value="Camera + GPS" />
    </div>
    <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-start gap-4">
      <Smartphone className="w-8 h-8 text-blue-600 shrink-0" />
      <div className="text-sm text-slate-700 space-y-1">
        <div className="font-semibold text-slate-900">Production Mobile Architecture</div>
        <p>Site supervisors & engineers use the native Flutter Android/iOS app in <code>mobile/</code> for offline DPR entry, Purchase Requisitions, GRN verification, QR stock scanning, and Machinery meter/fuel logs — syncing atomically into MySQL.</p>
      </div>
    </div>
  </div>
);

const RolesMatrixView: React.FC = () => {
  const qc = useQueryClient();
  const [selectedRoleId, setSelectedRoleId] = useState<number>(2);
  const [newRoleName, setNewRoleName] = useState('');
  const { data: matrixData } = useQuery({ queryKey: ['settings-matrix'], queryFn: async () => (await api.get('/settings/roles/matrix')).data.data });

  const togglePerm = useMutation({
    mutationFn: ({ permission_id, allowed }: { permission_id: number; allowed: boolean }) =>
      api.put('/settings/roles/matrix', { updates: [{ role_id: selectedRoleId, permission_id, allowed }] }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings-matrix'] }),
  });

  const addRoleMut = useMutation({
    mutationFn: () => api.post('/settings/roles', { name: newRoleName }),
    onSuccess: () => {
      setNewRoleName('');
      qc.invalidateQueries({ queryKey: ['settings-matrix'] });
    },
  });

  const roles = matrixData?.roles || [];
  const perms = matrixData?.permissions || [];
  const rpSet = new Set((matrixData?.rolePermissions || []).filter((rp: any) => rp.allowed).map((rp: any) => `${rp.role_id}:${rp.permission_id}`));
  const modules = Array.from(new Set(perms.map((p: any) => p.module_key))) as string[];
  const actions = ['view', 'create', 'edit', 'delete', 'approve', 'reject', 'export'];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Roles & 7-Action Permission Matrix"
        actions={
          <div className="flex flex-wrap gap-2">
            <input
              placeholder="New custom role…"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              className="border rounded-lg px-3 py-1.5 text-sm bg-white"
            />
            <button onClick={() => addRoleMut.mutate()} disabled={!newRoleName.trim()} className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50">
              Add Role
            </button>
            <select value={selectedRoleId} onChange={(e) => setSelectedRoleId(Number(e.target.value))} className="border rounded-lg px-3 py-1.5 text-sm bg-white">
              {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        }
      />
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Module</th>
              {actions.map((a) => <th key={a} className="px-4 py-3 text-center">{a}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y">
            {modules.map((mod) => (
              <tr key={mod}>
                <td className="px-4 py-2.5 font-medium capitalize">{mod.replace(/_/g, ' ')}</td>
                {actions.map((act) => {
                  const perm = perms.find((p: any) => p.module_key === mod && p.action_key === act);
                  const checked = perm ? rpSet.has(`${selectedRoleId}:${perm.id}`) : false;
                  return (
                    <td key={act} className="px-4 py-2.5 text-center">
                      {perm && (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => togglePerm.mutate({ permission_id: perm.id, allowed: e.target.checked })}
                          className="w-4 h-4 accent-blue-600"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SettingsPage: React.FC<{ section: 'company' | 'users' | 'roles' | 'approval' | 'audit' | 'integrations' | 'security' | 'backup' }> = ({ section }) => {
  const qc = useQueryClient();
  const { data: comp } = useQuery({ queryKey: ['company-profile'], enabled: section === 'company', queryFn: async () => (await api.get('/company/profile')).data.data });
  const { data: usersData } = useQuery({ queryKey: ['settings-users'], enabled: section === 'users', queryFn: async () => (await api.get('/settings/users')).data.data });
  const { data: rules = [] } = useQuery({ queryKey: ['settings-approval'], enabled: section === 'approval', queryFn: async () => (await api.get('/settings/approval-matrix')).data.data });
  const { data: audit = [] } = useQuery({ queryKey: ['settings-audit'], enabled: section === 'audit', queryFn: async () => (await api.get('/settings/audit-trail')).data.data });
  const { data: gov } = useQuery({ queryKey: ['settings-gov'], enabled: ['integrations', 'security', 'backup'].includes(section), queryFn: async () => (await api.get('/settings/governance')).data.data });

  const backupMut = useMutation({
    mutationFn: () => api.post('/settings/backups/run'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings-gov'] }),
  });

  if (section === 'users') {
    return (
      <div className="space-y-4">
        <PageHeader title="Company Users" />
        <DataTable
          columns={[
            { key: 'full_name', header: 'Name' },
            { key: 'email', header: 'Email' },
            { key: 'role_name', header: 'Role' },
            { key: 'branch_name', header: 'Branch' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={usersData?.users || []}
        />
      </div>
    );
  }

  if (section === 'roles') {
    return <RolesMatrixView />;
  }

  if (section === 'approval') {
    return (
      <div className="space-y-4">
        <PageHeader title="Value-Based Approval Matrix" />
        <DataTable
          columns={[
            { key: 'module_key', header: 'Module' },
            { key: 'rule_name', header: 'Rule' },
            { key: 'min_amount', header: 'Min Amount', align: 'right', render: (r) => formatINR(r.min_amount) },
            { key: 'approver_role_name', header: 'Approver Role' },
            { key: 'step_order', header: 'Level', align: 'right' },
            { key: 'is_enabled', header: 'Status', render: (r) => <StatusBadge status={r.is_enabled ? 'active' : 'inactive'} /> },
          ]}
          data={rules}
        />
      </div>
    );
  }

  if (section === 'audit') {
    return (
      <div className="space-y-4">
        <PageHeader title="System Audit Trail" />
        <DataTable
          columns={[
            { key: 'created_at', header: 'Timestamp', render: (r) => String(r.created_at).slice(0, 19).replace('T', ' ') },
            { key: 'actor_name', header: 'User' },
            { key: 'module_key', header: 'Module' },
            { key: 'action', header: 'Action' },
            { key: 'summary', header: 'Summary' },
            { key: 'source', header: 'Source' },
          ]}
          data={audit}
        />
      </div>
    );
  }

  if (section === 'integrations') {
    return (
      <div className="space-y-4">
        <PageHeader title="ERP, Banking & GST Integrations" />
        <DataTable
          columns={[
            { key: 'display_name', header: 'Integration' },
            { key: 'category', header: 'Category' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'last_sync_at', header: 'Last Sync', render: (r) => (r.last_sync_at ? String(r.last_sync_at).slice(0, 19).replace('T', ' ') : 'Never') },
          ]}
          data={gov?.integrations || []}
        />
      </div>
    );
  }

  if (section === 'security') {
    return (
      <div className="space-y-4">
        <PageHeader title="Enterprise Security Policies" />
        <DataTable
          columns={[
            { key: 'label', header: 'Security Control' },
            { key: 'description', header: 'Policy Description' },
            { key: 'is_enabled', header: 'State', render: (r) => <StatusBadge status={r.is_enabled ? 'active' : 'inactive'} /> },
          ]}
          data={gov?.security || []}
        />
      </div>
    );
  }

  if (section === 'backup') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Backup & Disaster Recovery"
          actions={
            <button onClick={() => backupMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              Run Backup Now
            </button>
          }
        />
        <DataTable
          columns={[
            { key: 'job_type', header: 'Backup Type' },
            { key: 'file_path', header: 'Archive Path' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'started_at', header: 'Timestamp', render: (r) => String(r.started_at).slice(0, 19).replace('T', ' ') },
          ]}
          data={gov?.backups || []}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Company Profile, Branches & Financial Years" />
      {comp?.company && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-2 gap-3 text-sm">
          <div><span className="text-slate-500">Company:</span> <strong>{comp.company.name}</strong></div>
          <div><span className="text-slate-500">GSTIN:</span> <strong>{comp.company.gstin}</strong></div>
          <div><span className="text-slate-500">PAN:</span> <strong>{comp.company.pan}</strong></div>
          <div><span className="text-slate-500">Email:</span> <strong>{comp.company.email}</strong></div>
        </div>
      )}
      <DataTable
        columns={[
          { key: 'code', header: 'Branch Code' },
          { key: 'name', header: 'Branch Name' },
          { key: 'city', header: 'City' },
          { key: 'state', header: 'State' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={comp?.branches || []}
      />
    </div>
  );
};

export const SuperAdminPage: React.FC = () => {
  const qc = useQueryClient();
  const { data: companies = [] } = useQuery({ queryKey: ['superadmin-companies'], queryFn: async () => (await api.get('/superadmin/companies')).data.data });
  const [name, setName] = useState('');
  const [legal, setLegal] = useState('');

  const addMut = useMutation({
    mutationFn: () => api.post('/superadmin/companies', { name, legal_name: legal }),
    onSuccess: () => {
      setName('');
      setLegal('');
      qc.invalidateQueries({ queryKey: ['superadmin-companies'] });
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Super Admin Control Panel" subtitle="Multi-company tenant provisioning & platform oversight" actions={<ShieldCheck className="w-6 h-6 text-indigo-600" />} />
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
        <input placeholder="Company Name" value={name} onChange={(e) => setName(e.target.value)} className="border rounded-lg px-3 py-2 text-sm flex-1" />
        <input placeholder="Legal Entity Name" value={legal} onChange={(e) => setLegal(e.target.value)} className="border rounded-lg px-3 py-2 text-sm flex-1" />
        <button onClick={() => addMut.mutate()} disabled={!name || !legal} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50">
          Provision Company
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'id', header: 'Tenant ID' },
          { key: 'name', header: 'Company' },
          { key: 'gstin', header: 'GSTIN' },
          { key: 'user_count', header: 'Users', align: 'right' },
          { key: 'project_count', header: 'Projects', align: 'right' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={companies}
      />
    </div>
  );
};
