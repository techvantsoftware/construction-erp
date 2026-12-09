import { query, queryOne } from '../config/db.js';
import { sendExcelExport, sendPdfExport } from './export.js';

/**
 * Builds parameterized WHERE clauses for company-scoped register endpoints.
 */
export function buildFilterWhere({
  companyId,
  tableAlias = '',
  filters = {},
  searchColumns = [],
  hasProjectId = true,
  dateColumn = 'created_at',
}) {
  const prefix = tableAlias ? `${tableAlias}.` : '';
  const clauses = [`${prefix}company_id = ?`];
  const params = [companyId];

  if (hasProjectId && filters.project_id && filters.project_id !== 'all') {
    clauses.push(`${prefix}project_id = ?`);
    params.push(Number(filters.project_id));
  }
  if (filters.status && filters.status !== 'all') {
    clauses.push(`${prefix}status = ?`);
    params.push(filters.status);
  }
  if (filters.from_date) {
    clauses.push(`DATE(${prefix}${dateColumn}) >= ?`);
    params.push(filters.from_date);
  }
  if (filters.to_date) {
    clauses.push(`DATE(${prefix}${dateColumn}) <= ?`);
    params.push(filters.to_date);
  }
  if (filters.search && searchColumns.length > 0) {
    const like = `%${filters.search.trim()}%`;
    clauses.push(`(${searchColumns.map((c) => `${c} LIKE ?`).join(' OR ')})`);
    searchColumns.forEach(() => params.push(like));
  }

  return { whereSql: clauses.join(' AND '), params };
}

export async function paginatedQuery({ baseSelect, fromSql, whereSql, params, orderBy = 'id DESC', page = 1, limit = 25 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
  const offset = (safePage - 1) * safeLimit;

  const countRow = await queryOne(`SELECT COUNT(*) AS total ${fromSql} WHERE ${whereSql}`, params);
  const rows = await query(
    `${baseSelect} ${fromSql} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ${safeLimit} OFFSET ${offset}`,
    params
  );

  return {
    rows,
    meta: { page: safePage, limit: safeLimit, total: Number(countRow?.total || 0) },
  };
}

export async function handleTableExport(req, res, { title, filenameBase, columns, rows }) {
  const format = (req.query.format || 'xlsx').toLowerCase();
  if (format === 'pdf') {
    return sendPdfExport(res, { title, filename: `${filenameBase}.pdf`, columns, rows });
  }
  return sendExcelExport(res, { sheetName: title.slice(0, 30), filename: `${filenameBase}.xlsx`, columns, rows });
}
