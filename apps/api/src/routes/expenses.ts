import { Hono } from 'hono';
import {
  expenseSchema,
  expenseUpdateSchema,
  type Expense,
  type ExpenseDayTotal,
  type ExpenseListResult,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { auditNames } from '../db/audit';
import { mapExpense, type ExpenseRow } from '../db/opsRows';
import { assertCategoryActive, assertExpensePayment, assertLocationExists } from '../lib/expense-rules';
import { buildExpenseFilters } from '../lib/expense-filters';
import { loadExpenseSummary, parseSummaryLimit } from '../lib/expense-summary';
import { conflict, notFound } from '../lib/http-error';
import { parsePagination, requireIdParam } from '../lib/params';
import { parseBody } from '../lib/validate';
import { requireAuth, requireRole } from '../middleware/auth';

/** Gastos: solo owner/admin. El seller no ve ni registra egresos. */
export const expenseRoutes = new Hono<AppEnv>();
expenseRoutes.use('*', requireAuth, requireRole('owner', 'admin'));

const NO_OPEN_SESSION = 'Abre la caja del puesto para registrar gastos pagados de caja';
const DEFAULT_PAGE_SIZE = 50;

/** Gasto + nombres de quien lo registró y de quien lo editó por última vez. */
const EXPENSE_SELECT = `SELECT e.*, ${auditNames('e', { editable: true })} FROM expenses e`;

/** Total diario de los días de la página (rango contiguo por el orden desc; sin `IN (...)` por el tope de D1). */
async function loadDayTotals(
  db: D1Database,
  where: string,
  params: Array<string | number>,
  dates: string[],
): Promise<ExpenseDayTotal[]> {
  if (dates.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT e.date AS date, SUM(e.amount_cents) AS totalCents FROM expenses e
        ${where} AND e.date BETWEEN ? AND ? GROUP BY e.date ORDER BY e.date DESC`,
    )
    .bind(...params, dates[dates.length - 1], dates[0])
    .all<ExpenseDayTotal>();
  return results;
}

expenseRoutes.get('/', async (c) => {
  const { page, pageSize } = parsePagination(c, DEFAULT_PAGE_SIZE);
  const { where, params } = buildExpenseFilters(c);
  const db = c.env.DB;
  const [totals, { results }] = await Promise.all([
    db
      .prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(e.amount_cents), 0) AS totalCents FROM expenses e ${where}`)
      .bind(...params)
      .first<{ total: number; totalCents: number }>(),
    db
      .prepare(`${EXPENSE_SELECT} ${where} ORDER BY e.date DESC, e.id DESC LIMIT ? OFFSET ?`)
      .bind(...params, pageSize, (page - 1) * pageSize)
      .all<ExpenseRow>(),
  ]);
  const body: ExpenseListResult = {
    items: results.map(mapExpense),
    page,
    pageSize,
    total: totals?.total ?? 0,
    totalCents: totals?.totalCents ?? 0,
    dayTotals: await loadDayTotals(db, where, params, [...new Set(results.map((r) => r.date))]),
  };
  return c.json(body);
});

/** Resumen del filtro (total, por categoría, últimos N). */
expenseRoutes.get('/summary', async (c) => {
  return c.json(await loadExpenseSummary(c.env.DB, buildExpenseFilters(c), parseSummaryLimit(c)));
});

/**
 * Alta atómica: un gasto "de caja" solo se inserta si el puesto tiene caja
 * abierta en ese mismo statement (sin carrera con el cierre) y toma su session_id.
 */
expenseRoutes.post('/', async (c) => {
  const body = await parseBody(c, expenseSchema);
  const db = c.env.DB;
  await assertExpensePayment(db, body);
  await assertCategoryActive(db, body.categoryId);
  await assertLocationExists(db, body.locationId);

  const row = await db
    .prepare(
      `INSERT INTO expenses (date, amount_cents, category_id, location_id, description, payment_method,
                             paid_from_register, session_id, created_by)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7,
              CASE WHEN ?7 = 1 THEN (SELECT id FROM cash_sessions WHERE location_id = ?4 AND closed_at IS NULL) END, ?8
        WHERE ?7 = 0 OR EXISTS (SELECT 1 FROM cash_sessions WHERE location_id = ?4 AND closed_at IS NULL)
       RETURNING id`,
    )
    .bind(
      body.date,
      body.amountCents,
      body.categoryId,
      body.locationId,
      body.description,
      body.paymentMethod,
      body.paidFromRegister ? 1 : 0,
      c.get('user').id,
    )
    .first<{ id: number }>();
  if (!row) throw conflict(NO_OPEN_SESSION);
  return c.json(mapExpense(await findLiveExpense(db, row.id)), 201);
});

async function findLiveExpense(db: D1Database, id: number): Promise<ExpenseRow> {
  const row = await db.prepare(`${EXPENSE_SELECT} WHERE e.id = ? AND e.deleted_at IS NULL`).bind(id).first<ExpenseRow>();
  if (!row) throw notFound('Gasto no encontrado');
  return row;
}

/**
 * Edición. La caja de un gasto "de caja" no cambia: tampoco su puesto. Pasar
 * un gasto a "de caja" lo liga a la caja abierta del puesto (el UPDATE lo exige).
 */
expenseRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const patch = await parseBody(c, expenseUpdateSchema);
  const db = c.env.DB;
  const row = await findLiveExpense(db, id);
  const next = {
    date: patch.date ?? row.date,
    amountCents: patch.amountCents ?? row.amount_cents,
    categoryId: patch.categoryId ?? row.category_id,
    locationId: patch.locationId === undefined ? row.location_id : patch.locationId,
    description: patch.description ?? row.description,
    paymentMethod: patch.paymentMethod ?? row.payment_method,
    paidFromRegister: patch.paidFromRegister ?? Boolean(row.paid_from_register),
  };
  await assertExpensePayment(db, next);
  if (next.categoryId !== row.category_id) await assertCategoryActive(db, next.categoryId);
  if (next.locationId !== row.location_id) {
    await assertLocationExists(db, next.locationId);
    if (row.paid_from_register && next.paidFromRegister) {
      throw conflict('No puedes cambiar el puesto de un gasto pagado de caja');
    }
  }

  const wasRegister = Boolean(row.paid_from_register);
  const updated = await db
    .prepare(
      `UPDATE expenses SET date = ?1, amount_cents = ?2, category_id = ?3, location_id = ?4, description = ?5,
              payment_method = ?6, paid_from_register = ?7, updated_by = ?10, updated_at = datetime('now'),
              session_id = CASE WHEN ?7 = 0 THEN NULL WHEN ?9 = 1 THEN session_id
                                ELSE (SELECT id FROM cash_sessions WHERE location_id = ?4 AND closed_at IS NULL) END
        WHERE id = ?8 AND deleted_at IS NULL
          AND (?7 = 0 OR ?9 = 1 OR EXISTS (SELECT 1 FROM cash_sessions WHERE location_id = ?4 AND closed_at IS NULL))
        RETURNING id`,
    )
    .bind(
      next.date,
      next.amountCents,
      next.categoryId,
      next.locationId,
      next.description,
      next.paymentMethod,
      next.paidFromRegister ? 1 : 0,
      id,
      wasRegister ? 1 : 0,
      c.get('user').id,
    )
    .first<{ id: number }>();
  if (!updated) throw conflict(NO_OPEN_SESSION);
  return c.json(mapExpense(await findLiveExpense(db, id)) satisfies Expense);
});

/** Borrado lógico (`deleted_at`); sale de reportes y del efectivo esperado. */
expenseRoutes.delete('/:id', async (c) => {
  const id = requireIdParam(c);
  const db = c.env.DB;
  await findLiveExpense(db, id);
  await db.prepare("UPDATE expenses SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL").bind(id).run();
  return c.json({ id });
});
