import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QrCode } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, FilterBar, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const InventoryPage: React.FC<{ view: 'overview' | 'items' | 'locations' | 'transfers' | 'issues' | 'valuation' }> = ({ view }) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const { data: dash } = useQuery({ queryKey: ['inv-dash'], enabled: view === 'overview', queryFn: async () => (await api.get('/inventory/dashboard')).data.data });
  const { data: items = [] } = useQuery({ queryKey: ['inv-items'], enabled: view === 'items', queryFn: async () => (await api.get('/inventory/items')).data.data });
  const { data: locs = [] } = useQuery({ queryKey: ['inv-locs'], enabled: view === 'locations', queryFn: async () => (await api.get('/inventory/locations')).data.data });
  const { data: trfs = [] } = useQuery({ queryKey: ['inv-trfs'], enabled: view === 'transfers', queryFn: async () => (await api.get('/inventory/transfers')).data.data });
  const { data: issues = [] } = useQuery({ queryKey: ['inv-issues'], enabled: view === 'issues', queryFn: async () => (await api.get('/inventory/issues')).data.data });
  const { data: valuation = [] } = useQuery({ queryKey: ['inv-val'], enabled: view === 'valuation', queryFn: async () => (await api.get('/inventory/valuation')).data.data });

  if (view === 'overview') {
    return (
      <div className="space-y-5">
        <PageHeader title="Inventory & Store Overview" subtitle="Real-time site store & central warehouse stock levels" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard title="Material SKUs" value={dash?.stats?.total_items ?? 0} onClick={() => navigate('/inventory/items')} />
          <KpiCard title="Total Stock Value" value={formatINR(dash?.stats?.total_value)} onClick={() => navigate('/inventory/valuation')} />
          <KpiCard title="Low Stock Alerts" value={dash?.lowStockCount ?? 0} accent="rose" />
          <KpiCard title="Store Locations" value="2+" onClick={() => navigate('/inventory/locations')} />
        </div>
        <DataTable
          columns={[
            { key: 'item_code', header: 'Code' },
            { key: 'name', header: 'Low Stock Material' },
            { key: 'qty_on_hand', header: 'On Hand', align: 'right' },
            { key: 'min_stock_level', header: 'Minimum Level', align: 'right' },
          ]}
          data={dash?.lowStock || []}
          emptyText="No materials below minimum stock level."
        />
      </div>
    );
  }

  if (view === 'items') {
    const filtered = items.filter((i: any) => `${i.item_code} ${i.name} ${i.qr_code}`.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="space-y-4">
        <PageHeader title="Material Master" />
        <FilterBar search={search} onSearchChange={setSearch} placeholder="Search by code, name, or QR tag…" />
        <DataTable
          onRowClick={(r) => navigate(`/inventory/item/${r.id}`)}
          columns={[
            { key: 'item_code', header: 'Item Code' },
            { key: 'name', header: 'Material Name' },
            { key: 'category_name', header: 'Category' },
            { key: 'uom_code', header: 'UOM' },
            { key: 'qr_code', header: 'QR / Asset Tag' },
            { key: 'total_qty', header: 'Total Stock', align: 'right' },
            { key: 'standard_rate', header: 'Std Rate', align: 'right', render: (r) => formatINR(r.standard_rate) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={filtered}
        />
      </div>
    );
  }

  if (view === 'locations') {
    return (
      <div className="space-y-4">
        <PageHeader title="Warehouses & Site Stores" />
        <DataTable
          columns={[
            { key: 'code', header: 'Location Code' },
            { key: 'name', header: 'Location Name' },
            { key: 'location_type', header: 'Type' },
            { key: 'project_code', header: 'Project' },
            { key: 'item_count', header: 'SKUs', align: 'right' },
            { key: 'stock_value', header: 'Value', align: 'right', render: (r) => formatINR(r.stock_value) },
          ]}
          data={locs}
        />
      </div>
    );
  }

  if (view === 'transfers') {
    return (
      <div className="space-y-4">
        <PageHeader title="Material Transfers" />
        <DataTable
          columns={[
            { key: 'transfer_no', header: 'Transfer No.' },
            { key: 'from_location', header: 'From Store' },
            { key: 'to_location', header: 'To Store' },
            { key: 'transfer_date', header: 'Date', render: (r) => String(r.transfer_date).slice(0, 10) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={trfs}
        />
      </div>
    );
  }

  if (view === 'issues') {
    return (
      <div className="space-y-4">
        <PageHeader title="Site Material Issues" />
        <DataTable
          columns={[
            { key: 'issue_no', header: 'Issue No.' },
            { key: 'project_code', header: 'Project' },
            { key: 'location_name', header: 'Store' },
            { key: 'issued_to', header: 'Issued To' },
            { key: 'issue_date', header: 'Date', render: (r) => String(r.issue_date).slice(0, 10) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={issues}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Inventory Valuation" />
      <DataTable
        columns={[
          { key: 'item_code', header: 'Item Code' },
          { key: 'name', header: 'Material' },
          { key: 'location_name', header: 'Location' },
          { key: 'condition_status', header: 'Condition', render: (r) => <StatusBadge status={r.condition_status} /> },
          { key: 'qty_on_hand', header: 'Qty', align: 'right' },
          { key: 'avg_unit_cost', header: 'Unit Cost', align: 'right', render: (r) => formatINR(r.avg_unit_cost) },
          { key: 'total_value', header: 'Total Value', align: 'right', render: (r) => formatINR(r.total_value) },
        ]}
        data={valuation}
      />
    </div>
  );
};

export const InventoryItemDetailPage: React.FC = () => {
  const { id } = useParams();
  const { data } = useQuery({ queryKey: ['inv-item', id], queryFn: async () => (await api.get(`/inventory/items/${id}`)).data.data });
  if (!data) return <div className="text-sm text-slate-500">Loading item 360°…</div>;
  const { item, stockByLocation, ledger, qrDataUrl } = data;

  return (
    <div className="space-y-5">
      <PageHeader title={`${item.item_code} — ${item.name}`} subtitle={item.specification} />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <DataTable
            columns={[
              { key: 'location_code', header: 'Location Code' },
              { key: 'location_name', header: 'Store' },
              { key: 'condition_status', header: 'Condition', render: (r) => <StatusBadge status={r.condition_status} /> },
              { key: 'qty_on_hand', header: 'Qty On Hand', align: 'right' },
            ]}
            data={stockByLocation || []}
          />
          <DataTable
            columns={[
              { key: 'txn_type', header: 'Movement Type' },
              { key: 'ref_code', header: 'Reference' },
              { key: 'location_name', header: 'Location' },
              { key: 'qty_delta', header: 'Qty Delta', align: 'right' },
              { key: 'balance_after', header: 'Balance', align: 'right' },
            ]}
            data={ledger || []}
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
            <QrCode className="w-4 h-4 text-blue-600" /> QR / Barcode Tag
          </div>
          {qrDataUrl && <img src={qrDataUrl} alt={item.qr_code} className="w-44 h-44 border rounded-lg p-2" />}
          <div className="mt-3 text-sm font-mono font-semibold text-slate-900">{item.qr_code}</div>
          <div className="text-xs text-slate-500 mt-1">Scan via Flutter Mobile App for instant issue/transfer</div>
        </div>
      </div>
    </div>
  );
};
