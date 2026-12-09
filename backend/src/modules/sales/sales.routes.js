import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { buildFilterWhere, handleTableExport, paginatedQuery } from '../../utils/crudFactory.js';
import { logAudit } from '../../utils/audit.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get(
  '/sales/dashboard',
  requirePermission('sales', 'view'),
  asyncHandler(async (req, res) => {
    const companyId = req.user.company_id;
    const summary = await queryOne(
      `SELECT COUNT(*) AS total_bills,
              COALESCE(SUM(bill_amount),0) AS total_billed,
              COALESCE(SUM(received_amount),0) AS total_received,
              COALESCE(SUM(balance_amount),0) AS total_receivable,
              COALESCE(SUM(retention_amount),0) AS total_retention
       FROM ra_bills WHERE company_id = ?`,
      [companyId]
    );

    const projectSummary = await query(
      `SELECT p.id, p.code, p.name, p.contract_value,
              COUNT(r.id) AS bill_count,
              COALESCE(SUM(r.bill_amount),0) AS billed,
              COALESCE(SUM(r.received_amount),0) AS received,
              COALESCE(SUM(r.balance_amount),0) AS balance
       FROM projects p
       LEFT JOIN ra_bills r ON r.project_id = p.id
       WHERE p.company_id = ?
       GROUP BY p.id`,
      [companyId]
    );

    res.json({ success: true, data: { summary, projectSummary } });
  })
);

router.get(
  '/sales/ra-bills',
  requirePermission('sales', 'view'),
  asyncHandler(async (req, res) => {
    const { whereSql, params } = buildFilterWhere({
      companyId: req.user.company_id,
      tableAlias: 'r',
      filters: req.query,
      searchColumns: ['r.bill_no', 'r.work_portion', 'p.code', 'p.name'],
      dateColumn: 'bill_date',
    });
    const { rows, meta } = await paginatedQuery({
      baseSelect: 'SELECT r.*, p.code AS project_code, p.name AS project_name, s.name AS site_name',
      fromSql: 'FROM ra_bills r JOIN projects p ON p.id = r.project_id LEFT JOIN project_sites s ON s.id = r.site_id',
      whereSql,
      params,
      orderBy: 'r.bill_date DESC, r.id DESC',
      page: req.query.page,
      limit: req.query.limit,
    });
    res.json({ success: true, data: rows, meta });
  })
);

router.get(
  '/sales/ra-bills/export',
  requirePermission('sales', 'export'),
  asyncHandler(async (req, res) => {
    const rows = await query(
      `SELECT r.bill_no, p.code AS project_code, r.work_portion, r.bill_date, r.bill_amount, r.retention_amount, r.gst_amount, r.received_amount, r.balance_amount, r.status
       FROM ra_bills r JOIN projects p ON p.id = r.project_id WHERE r.company_id = ? ORDER BY r.bill_date DESC`,
      [req.user.company_id]
    );
    return handleTableExport(req, res, {
      title: 'RA Bills Register',
      filenameBase: 'ra-bills-register',
      columns: [
        { header: 'RA Bill No.', key: 'bill_no', width: 16 },
        { header: 'Project', key: 'project_code', width: 14 },
        { header: 'Work Portion', key: 'work_portion', width: 32 },
        { header: 'Bill Date', key: 'bill_date', width: 14 },
        { header: 'Bill Amount', key: 'bill_amount', width: 16 },
        { header: 'Retention', key: 'retention_amount', width: 14 },
        { header: 'GST', key: 'gst_amount', width: 14 },
        { header: 'Received', key: 'received_amount', width: 16 },
        { header: 'Balance', key: 'balance_amount', width: 16 },
        { header: 'Status', key: 'status', width: 14 },
      ],
      rows,
    });
  })
);

router.post(
  '/sales/ra-bills',
  requirePermission('sales', 'create'),
  validateBody(
    z.object({
      project_id: z.number().int(),
      site_id: z.number().int().optional(),
      bill_no: z.string().min(2),
      work_portion: z.string().min(2),
      bill_date: z.string(),
      due_date: z.string().optional(),
      bill_amount: z.number().positive(),
      retention_amount: z.number().nonnegative(),
      security_deposit: z.number().nonnegative().default(0),
      gst_amount: z.number().nonnegative().default(0),
      status: z.enum(['draft', 'submitted']).default('submitted'),
      remarks: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const chequeAmount = Number(b.bill_amount) + Number(b.gst_amount) - Number(b.retention_amount) - Number(b.security_deposit);
    const created = await withTransaction(async (conn) => {
      const [r] = await conn.query(
        `INSERT INTO ra_bills
          (company_id, project_id, site_id, bill_no, work_portion, bill_date, submitted_date, due_date, bill_amount, retention_amount, security_deposit, gst_amount, cheque_amount, received_amount, balance_amount, status, remarks, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
        [
          req.user.company_id, b.project_id, b.site_id || null, b.bill_no, b.work_portion,
          b.bill_date, b.status === 'submitted' ? b.bill_date : null, b.due_date || null,
          b.bill_amount, b.retention_amount, b.security_deposit, b.gst_amount,
          chequeAmount, chequeAmount, b.status, b.remarks || null, req.user.id,
        ]
      );
      await logAudit({
        conn,
        companyId: req.user.company_id,
        userId: req.user.id,
        moduleKey: 'sales',
        entityType: 'ra_bill',
        entityId: r.insertId,
        action: 'CREATE',
        summary: `Created RA Bill ${b.bill_no} (${b.status})`,
      });
      const [rows] = await conn.query('SELECT * FROM ra_bills WHERE id = ?', [r.insertId]);
      return rows[0];
    });
    res.status(201).json({ success: true, data: created });
  })
);

router.get(
  '/sales/ra-bills/:id',
  requirePermission('sales', 'view'),
  asyncHandler(async (req, res) => {
    const bill = await queryOne(
      `SELECT r.*, p.code AS project_code, p.name AS project_name, p.client_name
       FROM ra_bills r JOIN projects p ON p.id = r.project_id
       WHERE (r.id = ? OR r.bill_no = ?) AND r.company_id = ?`,
      [Number(req.params.id) || 0, req.params.id, req.user.company_id]
    );
    if (!bill) throw notFound('RA Bill not found');
    const payments = await query('SELECT * FROM ra_bill_payments WHERE ra_bill_id = ? ORDER BY payment_date DESC', [bill.id]);
    const timeline = await query(
      `SELECT a.*, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
       WHERE a.company_id = ? AND a.entity_type = 'ra_bill' AND a.entity_id = ? ORDER BY a.created_at DESC`,
      [req.user.company_id, String(bill.id)]
    );
    res.json({ success: true, data: { bill, payments, timeline } });
  })
);

router.post(
  '/sales/ra-bills/:id/payments',
  requirePermission('sales', 'edit'),
  validateBody(z.object({ payment_date: z.string(), amount: z.number().positive(), mode: z.string().default('NEFT'), reference_no: z.string().optional(), remarks: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const updated = await withTransaction(async (conn) => {
      const [bills] = await conn.query('SELECT * FROM ra_bills WHERE id = ? AND company_id = ? FOR UPDATE', [req.params.id, req.user.company_id]);
      const bill = bills[0];
      if (!bill) throw notFound('RA Bill not found');

      await conn.query(
        `INSERT INTO ra_bill_payments (ra_bill_id, payment_date, amount, mode, reference_no, remarks, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [bill.id, b.payment_date, b.amount, b.mode, b.reference_no || null, b.remarks || null, req.user.id]
      );
      const newReceived = Number(bill.received_amount) + Number(b.amount);
      const newBalance = Math.max(0, Number(bill.cheque_amount) - newReceived);
      const newStatus = newBalance <= 0.01 ? 'paid' : 'partially_paid';

      await conn.query('UPDATE ra_bills SET received_amount = ?, balance_amount = ?, status = ? WHERE id = ?', [
        newReceived, newBalance, newStatus, bill.id,
      ]);
      const [after] = await conn.query('SELECT * FROM ra_bills WHERE id = ?', [bill.id]);
      return after[0];
    });
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/sales/receivables',
  requirePermission('sales', 'view'),
  asyncHandler(async (req, res) => {
    const rows = await query(
      `SELECT r.*, p.code AS project_code, p.name AS project_name,
              DATEDIFF(CURDATE(), COALESCE(r.due_date, r.bill_date)) AS overdue_days
       FROM ra_bills r JOIN projects p ON p.id = r.project_id
       WHERE r.company_id = ? AND r.balance_amount > 0
       ORDER BY overdue_days DESC`,
      [req.user.company_id]
    );
    const buckets = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
    for (const r of rows) {
      const d = Math.max(0, Number(r.overdue_days || 0));
      const bal = Number(r.balance_amount);
      if (d <= 30) buckets['0-30'] += bal;
      else if (d <= 60) buckets['31-60'] += bal;
      else if (d <= 90) buckets['61-90'] += bal;
      else buckets['90+'] += bal;
    }
    res.json({ success: true, data: { buckets, receivables: rows } });
  })
);

export default router;
