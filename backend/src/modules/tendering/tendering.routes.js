import express from 'express';
import { z } from 'zod';
import { query, queryOne } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { handleTableExport } from '../../utils/crudFactory.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get('/tendering/dashboard', requirePermission('tendering', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const rows = await query('SELECT * FROM tenders WHERE company_id = ? ORDER BY submission_deadline ASC', [companyId]);
  const summary = {
    totalTenders: rows.length,
    activeCount: rows.filter((r) => ['identified', 'evaluating', 'submitted'].includes(r.status)).length,
    wonCount: rows.filter((r) => r.status === 'won').length,
    lostCount: rows.filter((r) => r.status === 'lost').length,
    pipelineValue: rows.reduce((s, r) => s + Number(r.estimated_value || 0), 0),
    totalEmd: rows.reduce((s, r) => s + Number(r.emd_amount || 0), 0),
  };
  res.json({ success: true, data: { summary, tenders: rows } });
}));

router.get('/tendering/tenders', requirePermission('tendering', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM tenders WHERE company_id = ? ORDER BY id DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.get('/tendering/tenders/export', requirePermission('tendering', 'export'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT tender_no, title, authority, category, estimated_value, bid_amount, submission_deadline, current_rank, status FROM tenders WHERE company_id = ?', [req.user.company_id]);
  return handleTableExport(req, res, {
    title: 'Tender Register',
    filenameBase: 'tender-register',
    columns: [
      { header: 'Tender No', key: 'tender_no', width: 16 },
      { header: 'Title', key: 'title', width: 32 },
      { header: 'Authority', key: 'authority', width: 22 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Est Value', key: 'estimated_value', width: 16 },
      { header: 'Bid Amount', key: 'bid_amount', width: 16 },
      { header: 'Deadline', key: 'submission_deadline', width: 14 },
      { header: 'Rank', key: 'current_rank', width: 8 },
      { header: 'Status', key: 'status', width: 12 },
    ],
    rows,
  });
}));

router.post('/tendering/tenders', requirePermission('tendering', 'create'), validateBody(z.object({
  tender_no: z.string().min(2),
  title: z.string().min(2),
  authority: z.string().min(2),
  category: z.string().min(2),
  location: z.string().optional(),
  estimated_value: z.number().nonnegative(),
  emd_amount: z.number().nonnegative().default(0),
  bid_amount: z.number().nonnegative().default(0),
  submission_deadline: z.string(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO tenders (company_id, tender_no, title, authority, category, location, estimated_value, emd_amount, bid_amount, submission_deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.tender_no, b.title, b.authority, b.category, b.location || null, b.estimated_value, b.emd_amount, b.bid_amount, b.submission_deadline]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM tenders WHERE id = ?', [r.insertId]) });
}));

router.get('/tendering/tenders/:id', requirePermission('tendering', 'view'), asyncHandler(async (req, res) => {
  const tender = await queryOne(
    'SELECT * FROM tenders WHERE (id = ? OR tender_no = ?) AND company_id = ?',
    [Number(req.params.id) || 0, req.params.id, req.user.company_id]
  );
  if (!tender) throw notFound('Tender not found');
  const preBid = await query('SELECT * FROM tender_prebid_queries WHERE tender_id = ?', [tender.id]);
  const evaluations = await query('SELECT * FROM tender_evaluations WHERE tender_id = ?', [tender.id]);
  res.json({ success: true, data: { tender, preBid, evaluations } });
}));

router.post('/tendering/pre-bid', requirePermission('tendering', 'create'), validateBody(z.object({
  tender_id: z.number().int(),
  query_no: z.string().min(2),
  clause_ref: z.string().optional(),
  question: z.string().min(3),
  due_date: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO tender_prebid_queries (tender_id, query_no, clause_ref, question, due_date) VALUES (?, ?, ?, ?, ?)`,
    [b.tender_id, b.query_no, b.clause_ref || null, b.question, b.due_date || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM tender_prebid_queries WHERE id = ?', [r.insertId]) });
}));

router.patch('/tendering/pre-bid/:id/advance', requirePermission('tendering', 'edit'), asyncHandler(async (req, res) => {
  const row = await queryOne('SELECT * FROM tender_prebid_queries WHERE id = ?', [req.params.id]);
  if (!row) throw notFound('Query not found');
  const nextStatus = row.status === 'draft' ? 'submitted' : row.status === 'submitted' ? 'answered' : 'closed';
  await query('UPDATE tender_prebid_queries SET status = ? WHERE id = ?', [nextStatus, row.id]);
  res.json({ success: true, data: await queryOne('SELECT * FROM tender_prebid_queries WHERE id = ?', [row.id]) });
}));

export default router;
