import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError, badRequest, unauthorized, forbidden } from '../src/utils/errors.js';
import { buildFilterWhere } from '../src/utils/crudFactory.js';

test('AppError factory helpers set expected HTTP statuses', () => {
  const err1 = badRequest('Invalid field');
  assert.equal(err1 instanceof AppError, true);
  assert.equal(err1.statusCode, 400);

  assert.equal(unauthorized().statusCode, 401);
  assert.equal(forbidden().statusCode, 403);
});

test('buildFilterWhere enforces company_id isolation and parameterized filters', () => {
  const { whereSql, params } = buildFilterWhere({
    companyId: 7,
    tableAlias: 'po',
    filters: { project_id: '3', status: 'approved', search: 'PO-1024' },
    searchColumns: ['po.po_no'],
  });
  assert.match(whereSql, /po\.company_id = \?/);
  assert.match(whereSql, /po\.project_id = \?/);
  assert.match(whereSql, /po\.status = \?/);
  assert.deepEqual(params, [7, 3, 'approved', '%PO-1024%']);
});
