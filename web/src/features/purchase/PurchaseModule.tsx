import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { ApprovalTimeline, DataTable, FilterBar, FormModal, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const PurchaseRegisterPage: React.FC<{ view: 'hub' | 'pr' | 'rfq' | 'quotations' | 'comparison' | 'orders' | 'approvals' | 'qap' | 'grn' | 'tracking' | 'vendors' }> = ({ view }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const endpointMap: Record<string, string> = {
    hub: '/purchase/orders',
    pr: '/purchase/requisitions',
    rfq: '/purchase/rfq',
    quotations: '/purchase/quotations',
    comparison: '/purchase/comparison',
    orders: '/purchase/orders',
    approvals: '/purchase/orders?status=pending_approval',
    qap: '/purchase/qap',
    grn: '/purchase/grn',
    tracking: '/purchase/supply-tracking',
    vendors: '/vendors',
  };

  const { data } = useQuery({
    queryKey: ['purchase-view', view],
    queryFn: async () => (await api.get(endpointMap[view])).data.data,
  });

  const confirmGrnMut = useMutation({
    mutationFn: (id: number) => api.post(`/purchase/grn/${id}/confirm`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['purchase-view', 'grn'] }),
  });

  const rows = Array.isArray(data) ? data : data?.comparison || [];
  const filtered = rows.filter((r: any) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));

  const titles: Record<string, string> = {
    hub: 'Procurement Hub',
    pr: 'Purchase Requisitions & Material Indents',
    rfq: 'Request for Quotations (RFQ)',
    quotations: 'Vendor Quotations',
    comparison: 'Comparative Statement & AI Vendor Scoring',
    orders: 'Purchase Orders Register',
    approvals: 'Pending Purchase Order Approvals',
    qap: 'QAP & TPI Quality Assurance',
    grn: 'Goods Receipt Notes (GRN)',
    tracking: 'Supply Tracking Register',
    vendors: 'Vendor Master & Outstanding',
  };

  const [poForm, setPoForm] = useState({ project_id: '1', vendor_id: '1', po_no: `PO-${String(Date.now()).slice(-4)}`, po_date: new Date().toISOString().slice(0, 10), expected_delivery_date: new Date().toISOString().slice(0, 10), material_id: '1', ordered_qty: '100', unit_rate: '4850' });
  const createPoMut = useMutation({
    mutationFn: () => api.post('/purchase/orders', {
      project_id: Number(poForm.project_id),
      vendor_id: Number(poForm.vendor_id),
      po_no: poForm.po_no,
      po_date: poForm.po_date,
      expected_delivery_date: poForm.expected_delivery_date,
      items: [{ material_id: Number(poForm.material_id), ordered_qty: Number(poForm.ordered_qty), unit_rate: Number(poForm.unit_rate), gst_pct: 18 }],
    }),
    onSuccess: () => {
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['purchase-view'] });
    },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title={titles[view]}
        actions={
          (view === 'orders' || view === 'hub') && (
            <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Create PO
            </button>
          )
        }
      />

      {view === 'comparison' && data?.recommended && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-sm text-indigo-900">
          <strong>AI Vendor Recommendation:</strong> {data.recommended.vendor_name} ({data.recommended.quotation_no}) — Weighted Score{' '}
          <strong>{data.recommended.computed_score}/100</strong> at {formatINR(data.recommended.total_amount)}
        </div>
      )}

      <FilterBar search={search} onSearchChange={setSearch} />

      {view === 'vendors' ? (
        <DataTable
          columns={[
            { key: 'vendor_code', header: 'Code' },
            { key: 'name', header: 'Vendor Name' },
            { key: 'category', header: 'Category' },
            { key: 'gstin', header: 'GSTIN' },
            { key: 'rating', header: 'Rating', align: 'right' },
            { key: 'outstanding_balance', header: 'Outstanding', align: 'right', render: (r) => formatINR(r.outstanding_balance) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={filtered}
        />
      ) : view === 'grn' ? (
        <DataTable
          columns={[
            { key: 'grn_no', header: 'GRN No.' },
            { key: 'po_no', header: 'PO No.' },
            { key: 'project_code', header: 'Project' },
            { key: 'vendor_name', header: 'Vendor' },
            { key: 'location_name', header: 'Store' },
            { key: 'received_date', header: 'Date', render: (r) => String(r.received_date).slice(0, 10) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'actions',
              header: 'Action',
              render: (r) =>
                r.status === 'draft' ? (
                  <button onClick={() => confirmGrnMut.mutate(r.id)} className="text-xs px-2.5 py-1 rounded bg-emerald-600 text-white font-medium">
                    Confirm GRN
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Posted</span>
                ),
            },
          ]}
          data={filtered}
        />
      ) : view === 'pr' ? (
        <DataTable
          columns={[
            { key: 'pr_no', header: 'PR No.' },
            { key: 'project_code', header: 'Project' },
            { key: 'requester_name', header: 'Requested By' },
            { key: 'required_date', header: 'Required Date', render: (r) => String(r.required_date).slice(0, 10) },
            { key: 'priority', header: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={filtered}
        />
      ) : view === 'comparison' ? (
        <DataTable
          columns={[
            { key: 'quotation_no', header: 'Quote No.' },
            { key: 'rfq_no', header: 'RFQ' },
            { key: 'vendor_name', header: 'Vendor' },
            { key: 'total_amount', header: 'Quoted Amount', align: 'right', render: (r) => formatINR(r.total_amount) },
            { key: 'delivery_days', header: 'Delivery (Days)', align: 'right' },
            { key: 'computed_score', header: 'Weighted Score', align: 'right' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={filtered}
        />
      ) : (
        <DataTable
          onRowClick={(r) => r.po_no && navigate(`/purchase/orders/${r.id}`)}
          columns={[
            { key: 'po_no', header: 'PO / Ref No.' },
            { key: 'project_code', header: 'Project' },
            { key: 'vendor_name', header: 'Vendor' },
            { key: 'total_amount', header: 'Amount', align: 'right', render: (r) => formatINR(r.total_amount) },
            { key: 'expected_delivery_date', header: 'Expected Delivery', render: (r) => (r.expected_delivery_date ? String(r.expected_delivery_date).slice(0, 10) : '-') },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          data={filtered}
        />
      )}

      <FormModal open={modalOpen} title="Create Purchase Order" onClose={() => setModalOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <input placeholder="PO No." value={poForm.po_no} onChange={(e) => setPoForm({ ...poForm, po_no: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Project ID (1=VITA)" value={poForm.project_id} onChange={(e) => setPoForm({ ...poForm, project_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Vendor ID (1)" value={poForm.vendor_id} onChange={(e) => setPoForm({ ...poForm, vendor_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Material ID (1)" value={poForm.material_id} onChange={(e) => setPoForm({ ...poForm, material_id: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Ordered Qty" value={poForm.ordered_qty} onChange={(e) => setPoForm({ ...poForm, ordered_qty: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="number" placeholder="Unit Rate" value={poForm.unit_rate} onChange={(e) => setPoForm({ ...poForm, unit_rate: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => createPoMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Submit PO</button>
        </div>
      </FormModal>
    </div>
  );
};

export const PoDetailPage: React.FC = () => {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['po-detail', id], queryFn: async () => (await api.get(`/purchase/orders/${id}`)).data.data });

  const decideMut = useMutation({
    mutationFn: (decision: 'approved' | 'rejected') => api.post(`/purchase/orders/${data.po.id}/decision`, { decision }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['po-detail', id] }),
  });

  if (!data) return <div className="text-sm text-slate-500">Loading Purchase Order…</div>;
  const { po, items, approvalSteps } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Purchase Order ${po.po_no}`}
        subtitle={`${po.project_code} • ${po.vendor_name}`}
        actions={
          po.status === 'pending_approval' ? (
            <>
              <button onClick={() => decideMut.mutate('rejected')} className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 text-sm font-medium">Reject</button>
              <button onClick={() => decideMut.mutate('approved')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
                <CheckCircle className="w-4 h-4" /> Approve PO
              </button>
            </>
          ) : (
            <StatusBadge status={po.status} />
          )
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Subtotal" value={formatINR(po.subtotal)} />
        <KpiCard title="GST" value={formatINR(po.gst_amount)} />
        <KpiCard title="Total PO Value" value={formatINR(po.total_amount)} />
        <KpiCard title="Payment Terms" value={po.payment_terms || '30 Days'} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <DataTable
            columns={[
              { key: 'item_code', header: 'Item Code' },
              { key: 'material_name', header: 'Material' },
              { key: 'ordered_qty', header: 'Ordered', align: 'right' },
              { key: 'received_qty', header: 'Received', align: 'right' },
              { key: 'unit_rate', header: 'Rate', align: 'right', render: (r) => formatINR(r.unit_rate) },
              { key: 'line_total', header: 'Total', align: 'right', render: (r) => formatINR(r.line_total) },
            ]}
            data={items || []}
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Approval Trail</h3>
          <ApprovalTimeline steps={approvalSteps || []} />
        </div>
      </div>
    </div>
  );
};
