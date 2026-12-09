import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, FormModal, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const MachineryPage: React.FC<{ view: 'overview' | 'assets' | 'readings' | 'fuel' | 'maintenance' }> = ({ view }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [fuelForm, setFuelForm] = useState({ asset_id: '2', log_date: new Date().toISOString().slice(0, 10), fuel_liters: '', cost_amount: '', meter_reading: '', hours_since_last: '8' });

  const { data: assets = [] } = useQuery({ queryKey: ['mac-assets'], queryFn: async () => (await api.get('/machinery/assets')).data.data });
  const { data: readings = [] } = useQuery({ queryKey: ['mac-readings'], enabled: view === 'readings', queryFn: async () => (await api.get('/machinery/readings')).data.data });
  const { data: fuel = [] } = useQuery({ queryKey: ['mac-fuel'], enabled: view === 'fuel', queryFn: async () => (await api.get('/machinery/fuel')).data.data });
  const { data: maint = [] } = useQuery({ queryKey: ['mac-maint'], enabled: view === 'maintenance', queryFn: async () => (await api.get('/machinery/maintenance')).data.data });

  const addFuelMut = useMutation({
    mutationFn: () => api.post('/machinery/fuel', {
      asset_id: Number(fuelForm.asset_id),
      log_date: fuelForm.log_date,
      fuel_liters: Number(fuelForm.fuel_liters),
      cost_amount: Number(fuelForm.cost_amount || 0),
      meter_reading: Number(fuelForm.meter_reading || 0),
      hours_since_last: Number(fuelForm.hours_since_last || 8),
    }),
    onSuccess: () => {
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['mac-fuel'] });
    },
  });

  if (view === 'readings') {
    return (
      <div className="space-y-4">
        <PageHeader title="Daily Machinery Meter Readings" />
        <DataTable
          columns={[
            { key: 'asset_code', header: 'Asset Code' },
            { key: 'asset_name', header: 'Machine' },
            { key: 'reading_date', header: 'Date', render: (r) => String(r.reading_date).slice(0, 10) },
            { key: 'opening_reading', header: 'Opening', align: 'right' },
            { key: 'closing_reading', header: 'Closing', align: 'right' },
            { key: 'hours_worked', header: 'Hours Worked', align: 'right' },
          ]}
          data={readings}
        />
      </div>
    );
  }

  if (view === 'fuel') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Fuel Tracking & AI Efficiency Monitor"
          actions={
            <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Log Fuel
            </button>
          }
        />
        <DataTable
          columns={[
            { key: 'asset_code', header: 'Machine' },
            { key: 'asset_name', header: 'Asset Name' },
            { key: 'log_date', header: 'Date', render: (r) => String(r.log_date).slice(0, 10) },
            { key: 'fuel_liters', header: 'Liters', align: 'right' },
            { key: 'cost_amount', header: 'Cost', align: 'right', render: (r) => formatINR(r.cost_amount) },
            { key: 'computed_avg', header: 'Actual L/hr', align: 'right' },
            { key: 'standard_avg_per_hr', header: 'Std L/hr', align: 'right' },
            { key: 'is_anomaly', header: 'AI Monitor', render: (r) => <StatusBadge status={r.is_anomaly ? 'critical' : 'good'} /> },
          ]}
          data={fuel}
        />
        <FormModal open={modalOpen} title="Log Machinery Fuel" onClose={() => setModalOpen(false)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <select value={fuelForm.asset_id} onChange={(e) => setFuelForm({ ...fuelForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
              {assets.map((a: any) => <option key={a.id} value={a.id}>{a.asset_code} — {a.name}</option>)}
            </select>
            <input type="date" value={fuelForm.log_date} onChange={(e) => setFuelForm({ ...fuelForm, log_date: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
            <input type="number" placeholder="Fuel (Liters)" value={fuelForm.fuel_liters} onChange={(e) => setFuelForm({ ...fuelForm, fuel_liters: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
            <input type="number" placeholder="Hours Worked" value={fuelForm.hours_since_last} onChange={(e) => setFuelForm({ ...fuelForm, hours_since_last: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
            <input type="number" placeholder="Cost (₹)" value={fuelForm.cost_amount} onChange={(e) => setFuelForm({ ...fuelForm, cost_amount: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
            <input type="number" placeholder="Meter Reading" value={fuelForm.meter_reading} onChange={(e) => setFuelForm({ ...fuelForm, meter_reading: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
            <button onClick={() => addFuelMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Save Fuel Log</button>
          </div>
        </FormModal>
      </div>
    );
  }

  if (view === 'maintenance') {
    return (
      <div className="space-y-4">
        <PageHeader title="Machinery Maintenance Schedule" />
        <DataTable
          columns={[
            { key: 'asset_code', header: 'Machine' },
            { key: 'asset_name', header: 'Name' },
            { key: 'maintenance_type', header: 'Type' },
            { key: 'scheduled_date', header: 'Scheduled Date', render: (r) => String(r.scheduled_date).slice(0, 10) },
            { key: 'cost_amount', header: 'Cost', align: 'right', render: (r) => formatINR(r.cost_amount) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={maint}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Machinery & Fleet Management" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Total Fleet" value={assets.length} />
        <KpiCard title="Active Assets" value={assets.filter((a: any) => a.status === 'active').length} accent="green" />
        <KpiCard title="Maintenance" value={assets.filter((a: any) => a.status === 'maintenance').length} accent="amber" />
        <KpiCard title="Fleet Utilization" value="71%" />
      </div>
      <DataTable
        onRowClick={(r) => navigate(`/machinery/assets/${r.id}`)}
        columns={[
          { key: 'asset_code', header: 'Code' },
          { key: 'name', header: 'Machine Name' },
          { key: 'category', header: 'Category' },
          { key: 'project_code', header: 'Project' },
          { key: 'current_hours', header: 'Meter Hours', align: 'right' },
          { key: 'standard_avg_per_hr', header: 'Std L/hr', align: 'right' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={assets}
      />
    </div>
  );
};

export const MachineryDetailPage: React.FC = () => {
  const { id } = useParams();
  const { data } = useQuery({ queryKey: ['mac-detail', id], queryFn: async () => (await api.get(`/machinery/assets/${id}`)).data.data });
  if (!data) return <div className="text-sm text-slate-500">Loading Machinery Asset…</div>;
  const { asset, readings, fuelLogs } = data;
  return (
    <div className="space-y-5">
      <PageHeader title={`${asset.asset_code} — ${asset.name}`} subtitle={`${asset.make_model || ''} • Reg: ${asset.registration_no || '-'}`} actions={<StatusBadge status={asset.status} />} />
      <DataTable
        columns={[
          { key: 'reading_date', header: 'Reading Date', render: (r) => String(r.reading_date).slice(0, 10) },
          { key: 'opening_reading', header: 'Opening', align: 'right' },
          { key: 'closing_reading', header: 'Closing', align: 'right' },
          { key: 'hours_worked', header: 'Hours Worked', align: 'right' },
        ]}
        data={readings || []}
      />
      <DataTable
        columns={[
          { key: 'log_date', header: 'Fuel Date', render: (r) => String(r.log_date).slice(0, 10) },
          { key: 'fuel_liters', header: 'Liters', align: 'right' },
          { key: 'computed_avg', header: 'Avg L/hr', align: 'right' },
          { key: 'is_anomaly', header: 'Status', render: (r) => <StatusBadge status={r.is_anomaly ? 'critical' : 'good'} /> },
        ]}
        data={fuelLogs || []}
      />
    </div>
  );
};
