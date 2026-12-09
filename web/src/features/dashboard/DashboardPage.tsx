import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Sparkles, Download, Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { KpiCard, PageHeader, SimpleBarChart, StatusBadge } from '../../components/shared/UiPrimitives';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { projectId, period } = useGlobalFilters();

  const { data: summary } = useQuery({
    queryKey: ['dashboard-summary', projectId, period],
    queryFn: async () => (await api.get('/dashboard/summary', { params: { project_id: projectId, period } })).data.data,
  });

  const { data: charts } = useQuery({
    queryKey: ['dashboard-charts', projectId],
    queryFn: async () => (await api.get('/dashboard/charts', { params: { project_id: projectId } })).data.data,
  });

  const k = summary?.kpis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Dashboard"
        subtitle={`Project scope: ${projectId === 'all' ? 'All Projects' : `#${projectId}`} • ${period.replace(/_/g, ' ')}`}
        actions={
          <>
            <a
              href="/api/v1/sales/ra-bills/export?format=pdf"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" /> Export
            </a>
            <button
              onClick={() => navigate('/dpr/create')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-blue-800"
            >
              <Plus className="w-4 h-4" /> New Entry
            </button>
          </>
        }
      />

      {/* 12 Clickable KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard title="Total Projects" value={k.totalProjects ?? 0} onClick={() => navigate('/project-360')} />
        <KpiCard title="Active Projects" value={k.activeProjects ?? 0} accent="green" onClick={() => navigate('/project-planning')} />
        <KpiCard title="Total Project Value" value={formatINR(k.totalProjectValue)} onClick={() => navigate('/sales/projects')} />
        <KpiCard title="Purchase Value" value={formatINR(k.purchaseValue)} onClick={() => navigate('/purchase/orders')} />
        <KpiCard title="Inventory Value" value={formatINR(k.inventoryValue)} onClick={() => navigate('/inventory/valuation')} />
        <KpiCard title="Pending Approvals" value={k.pendingApprovals ?? 0} accent="amber" onClick={() => navigate('/purchase/approvals')} />
        <KpiCard title="Pending RA Bills" value={k.pendingRaBillsCount ?? 0} subtitle={formatINR(k.pendingRaBillsValue)} onClick={() => navigate('/sales/ra-bills')} />
        <KpiCard title="Receivables" value={formatINR(k.receivables)} accent="amber" onClick={() => navigate('/sales/receivables')} />
        <KpiCard title="Payables" value={formatINR(k.payables)} accent="rose" onClick={() => navigate('/finance/creditors')} />
        <KpiCard title="BG Exposure" value={formatINR(k.bgExposure)} onClick={() => navigate('/finance/bg')} />
        <KpiCard title="LC Exposure" value={formatINR(k.lcExposure)} onClick={() => navigate('/finance/lc')} />
        <KpiCard title="Machinery Utilization" value={`${k.machineryUtilization ?? 71}%`} accent="green" onClick={() => navigate('/machinery/utilization')} />
      </div>

      {/* Management Attention & AI Insights */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900">Management Attention</h2>
          </div>
          <div className="space-y-2.5">
            {(summary?.anomalies || []).map((a: any) => (
              <div key={a.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50 flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-800">{a.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{a.description}</div>
                </div>
                <StatusBadge status={a.severity} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Pending Actions & Approvals</h2>
            </div>
            <button onClick={() => navigate('/ai-assistant')} className="text-xs text-blue-600 font-medium">
              Open AI Assistant →
            </button>
          </div>
          <div className="space-y-2.5">
            {(summary?.pendingActions || []).map((p: any, idx: number) => (
              <div
                key={idx}
                onClick={() => navigate(p.route)}
                className="p-3 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-800">{p.code}</div>
                  <div className="text-xs text-slate-500">{p.type}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold tabular-nums text-slate-900">{formatINR(p.amount)}</div>
                  <StatusBadge status="pending" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <SimpleBarChart
          title="Project Progress (%)"
          items={(charts?.projectProgress || []).map((p: any) => ({
            label: `${p.code} — ${p.name}`,
            value: Number(p.progress_pct),
            max: 100,
          }))}
        />
        <SimpleBarChart
          title="Projected Monthly Cash Receipts"
          items={(charts?.receivablesVsPayables || []).map((c: any) => ({
            label: c.month_label,
            value: Number(c.expected_receipts),
            formatted: formatINR(c.expected_receipts),
            color: 'bg-emerald-600',
          }))}
        />
      </div>

      {/* Project Portfolio & Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Project Portfolio</h2>
          <div className="space-y-3">
            {(summary?.portfolio || []).map((p: any) => (
              <div key={p.id} className="p-3 rounded-lg border border-slate-100 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{p.code} — {p.name}</div>
                  <div className="text-xs text-slate-500">{p.client_name} • Value {formatINR(p.contract_value)}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold tabular-nums text-blue-700">{p.progress_pct}%</div>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent System Activity</h2>
          <div className="space-y-2.5">
            {(summary?.recentActivity || []).map((act: any) => (
              <div key={act.id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
                <span className="font-semibold text-slate-800">{act.full_name || 'System'}</span>{' '}
                <span className="text-slate-600">{act.summary || act.action}</span>
                <div className="text-[11px] text-slate-400 mt-0.5 uppercase">{act.module_key} • {act.source}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
