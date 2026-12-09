import React, { useState } from 'react';
import { UploadCloud, Search, CheckCircle2, Clock, XCircle, X } from 'lucide-react';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['active', 'approved', 'paid', 'online', 'passed', 'qualified', 'completed', 'connected', 'healthy', 'good', 'confirmed', 'won'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['pending', 'pending_approval', 'submitted', 'evaluating', 'in_progress', 'partially_paid', 'partially_received', 'expiring_soon', 'at_risk', 'urgent', 'conditional'].includes(s)) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['high', 'critical', 'rejected', 'expired', 'overdue', 'failed', 'lost', 'cancelled', 'open', 'disconnected'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['draft', 'info', 'ai'].includes(s)) {
    cls = 'bg-indigo-50 text-indigo-700 border-indigo-200';
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const KpiCard: React.FC<{
  title: string;
  value: string | number;
  subtitle?: string;
  accent?: 'blue' | 'green' | 'amber' | 'rose' | 'slate';
  onClick?: () => void;
}> = ({ title, value, subtitle, accent = 'blue', onClick }) => {
  const bar = {
    blue: 'bg-blue-600',
    green: 'bg-emerald-600',
    amber: 'bg-amber-500',
    rose: 'bg-rose-600',
    slate: 'bg-slate-600',
  }[accent];

  return (
    <div
      onClick={onClick}
      className={`bg-white border border-slate-200 rounded-xl p-4 shadow-sm transition ${
        onClick ? 'cursor-pointer hover:border-blue-400 hover:shadow' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 line-clamp-2">
          {title}
        </span>
        <span className={`w-2 h-2 rounded-full shrink-0 ${bar}`} />
      </div>
      <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-slate-500 truncate">{subtitle}</div>}
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render?: (row: T) => React.ReactNode;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  emptyText = 'No records found.',
  onRowClick,
}: {
  columns: ColumnDef<T>[];
  data: T[];
  emptyText?: string;
  onRowClick?: (row: T) => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3 whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={row.id ?? idx}
                  onClick={() => onRowClick?.(row)}
                  className={`hover:bg-slate-50/80 transition ${onRowClick ? 'cursor-pointer' : ''}`}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-3 whitespace-nowrap tabular-nums text-slate-700 ${
                        c.align === 'right' ? 'text-right' : ''
                      }`}
                    >
                      {c.render ? c.render(row) : String(row[c.key] ?? '-')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const FilterBar: React.FC<{
  search: string;
  onSearchChange: (v: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
}> = ({ search, onSearchChange, placeholder = 'Search records…', children }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-3 mb-4 flex flex-wrap items-center gap-3">
    <div className="relative flex-1 min-w-[200px]">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
    {children}
  </div>
);

export const SimpleBarChart: React.FC<{
  title: string;
  items: { label: string; value: number; max?: number; color?: string; formatted?: string }[];
}> = ({ title, items }) => {
  const maxVal = Math.max(...items.map((i) => i.max ?? i.value), 1);
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-800 mb-3">{title}</h3>
      <div className="space-y-3">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 truncate">{item.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums">{item.formatted ?? `${item.value}%`}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${item.color || 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ApprovalTimeline: React.FC<{
  steps: { step_order: number; step_title: string; role_name?: string; action: string; actor_name?: string; acted_at?: string }[];
}> = ({ steps }) => (
  <div className="space-y-3">
    {steps.map((s) => (
      <div key={s.step_order} className="flex items-start gap-3">
        {s.action === 'approved' ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        ) : s.action === 'rejected' ? (
          <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        ) : (
          <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        )}
        <div className="flex-1 text-sm">
          <div className="font-medium text-slate-800">
            Step {s.step_order}: {s.step_title}
          </div>
          <div className="text-xs text-slate-500">
            {s.role_name} • {s.action.toUpperCase()} {s.actor_name ? `by ${s.actor_name}` : ''}
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const DocDropzone: React.FC<{
  label?: string;
  onFileSelected: (file: File) => void;
}> = ({ label = 'Drop PDF/Image here or click to upload', onFileSelected }) => {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  return (
    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 bg-slate-50 hover:bg-blue-50/40 hover:border-blue-400 cursor-pointer transition">
      <UploadCloud className="w-7 h-7 text-blue-600 mb-2" />
      <span className="text-sm font-medium text-slate-700">{selectedName || label}</span>
      <span className="text-xs text-slate-400 mt-1">PDF, JPG, PNG, XLSX up to 25MB</span>
      <input
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setSelectedName(f.name);
            onFileSelected(f);
          }
        }}
      />
    </label>
  );
};

export const FormModal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};
