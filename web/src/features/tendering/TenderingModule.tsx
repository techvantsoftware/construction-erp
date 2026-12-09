import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import { api, formatINR } from '../../api/client';
import { DataTable, FormModal, KpiCard, PageHeader, StatusBadge } from '../../components/shared/UiPrimitives';

export const TenderingPage: React.FC<{ view: 'dashboard' | 'tenders' | 'prebid' | 'evaluation' | 'history' }> = ({ view }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ tender_no: `TND-2026-${String(Date.now()).slice(-3)}`, title: '', authority: '', category: 'Water Supply', estimated_value: '', emd_amount: '', bid_amount: '', submission_deadline: '' });

  const { data } = useQuery({ queryKey: ['tendering-dash'], queryFn: async () => (await api.get('/tendering/dashboard')).data.data });

  const createMut = useMutation({
    mutationFn: () => api.post('/tendering/tenders', { ...form, estimated_value: Number(form.estimated_value), emd_amount: Number(form.emd_amount || 0), bid_amount: Number(form.bid_amount || 0) }),
    onSuccess: () => {
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['tendering-dash'] });
    },
  });

  const s = data?.summary || {};
  const tenders = data?.tenders || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={view === 'dashboard' ? 'Tendering & Bidding Dashboard' : `Tendering — ${view.toUpperCase()}`}
        actions={
          <>
            <a href="/api/v1/tendering/tenders/export?format=xlsx" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-sm font-medium">
              <Download className="w-4 h-4" /> Export Excel
            </a>
            <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Create Tender
            </button>
          </>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Total Tenders" value={s.totalTenders ?? 0} />
        <KpiCard title="Active Pipeline" value={s.activeCount ?? 0} accent="amber" />
        <KpiCard title="Pipeline Value" value={formatINR(s.pipelineValue)} />
        <KpiCard title="EMD Locked" value={formatINR(s.totalEmd)} accent="slate" />
      </div>
      <DataTable
        onRowClick={(r) => navigate(`/tendering/tenders/${r.id}`)}
        columns={[
          { key: 'tender_no', header: 'Tender No.' },
          { key: 'title', header: 'Title' },
          { key: 'authority', header: 'Authority' },
          { key: 'estimated_value', header: 'Est. Value', align: 'right', render: (r) => formatINR(r.estimated_value) },
          { key: 'submission_deadline', header: 'Deadline', render: (r) => String(r.submission_deadline).slice(0, 10) },
          { key: 'win_probability_pct', header: 'Win Prob', align: 'right', render: (r) => `${r.win_probability_pct}%` },
          { key: 'current_rank', header: 'Rank' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={tenders}
      />

      <FormModal open={modalOpen} title="Create Tender" onClose={() => setModalOpen(false)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <input placeholder="Tender No." value={form.tender_no} onChange={(e) => setForm({ ...form, tender_no: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Authority" value={form.authority} onChange={(e) => setForm({ ...form, authority: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input placeholder="Tender Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
          <input type="number" placeholder="Estimated Value (₹)" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          <input type="date" value={form.submission_deadline} onChange={(e) => setForm({ ...form, submission_deadline: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border text-sm">Cancel</button>
          <button onClick={() => createMut.mutate()} className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">Save Tender</button>
        </div>
      </FormModal>
    </div>
  );
};

export const TenderDetailPage: React.FC = () => {
  const { id } = useParams();
  const { data } = useQuery({ queryKey: ['tender-detail', id], queryFn: async () => (await api.get(`/tendering/tenders/${id}`)).data.data });
  if (!data) return <div className="text-sm text-slate-500">Loading Tender…</div>;
  const { tender, preBid } = data;

  return (
    <div className="space-y-5">
      <PageHeader title={`${tender.tender_no} — ${tender.title}`} subtitle={`${tender.authority} • ${tender.category}`} actions={<StatusBadge status={tender.status} />} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Estimated Value" value={formatINR(tender.estimated_value)} />
        <KpiCard title="Bid Amount" value={formatINR(tender.bid_amount)} />
        <KpiCard title="AI Win Probability" value={`${tender.win_probability_pct}%`} accent="green" />
        <KpiCard title="Current Rank" value={tender.current_rank || 'L1'} accent="amber" />
      </div>
      <DataTable
        columns={[
          { key: 'query_no', header: 'Query No.' },
          { key: 'clause_ref', header: 'Clause' },
          { key: 'question', header: 'Question' },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
        data={preBid || []}
      />
    </div>
  );
};
