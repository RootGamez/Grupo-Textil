import { Hono, type Context } from 'hono';
import { createSaleSchema, summarizeLines, voidSchema, type PaginatedResult, type Sale } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapSale, type SaleRow } from '../db/opsRows';
import { badRequest, conflict, forbidden, notFound } from '../lib/http-error';
import { parsePagination, requireIdParam } from '../lib/params';
import { optionalIdQuery, parseOptionalDays, utcDayConditions } from '../lib/period';
import { requirePaymentMethod } from '../lib/payment-method-check';
import { parseBody } from '../lib/validate';
import { insertSale } from '../lib/sale-create';
import { assertTotalWithinLimit, priceLines } from '../lib/sale-pricing';
import { discountCapFor } from '../lib/settings';
import { findSaleRow, findSaleRowByUuid, loadSaleDetail, SALE_SELECT, snapshotCustomer } from '../lib/sale-queries';
import { saleVoidMovementsStatement } from '../lib/sale-statements';
import {
  assertLocationInScope,
  findOpenSession,
  resolveLocationId,
  sellerLocationId,
} from '../lib/session-access';
import { requireAuth } from '../middleware/auth';

/** Ventas del POS: un seller opera en SU puesto; owner/admin en cualquiera. */
export const saleRoutes = new Hono<AppEnv>();
saleRoutes.use('*', requireAuth);

async function respondWithSale(c: Context<AppEnv>, row: SaleRow, status: 200 | 201): Promise<Response> {
  return c.json(await loadSaleDetail(c.env.DB, row), status);
}

saleRoutes.post('/', async (c) => {
  const body = await parseBody(c, createSaleSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);

  // Idempotencia: el reintento de un POST ya guardado devuelve la misma venta (200).
  const existing = await findSaleRowByUuid(db, body.clientUuid);
  if (existing) {
    assertLocationInScope(scope, existing.location_id);
    return respondWithSale(c, existing, 200);
  }

  const locationId = await resolveLocationId(db, user, body.locationId);
  const session = await findOpenSession(db, locationId);
  if (!session) throw conflict('Abre la caja antes de registrar ventas');

  const method = await requirePaymentMethod(db, body.paymentMethod);
  const lines = await priceLines(db, body.lines, { maxDiscountBp: await discountCapFor(db, user) });
  const totals = summarizeLines(lines);
  assertTotalWithinLimit(totals);
  const cashReceived = body.cashReceivedCents ?? null;
  if (cashReceived !== null && !method.isCash) throw badRequest('cashReceivedCents solo aplica al pagar en efectivo');
  if (cashReceived !== null && cashReceived < totals.totalCents) {
    throw badRequest('El efectivo recibido no alcanza para cubrir el total');
  }
  const customer = await snapshotCustomer(db, body.customerId, body.customerName, body.customerDocument);

  const result = await insertSale(db, {
    clientUuid: body.clientUuid,
    sessionId: session.id,
    userId: user.id,
    paymentMethod: method.key,
    cashReceivedCents: cashReceived,
    ...customer,
    note: body.note,
    lines,
    totals,
  });
  if (result === 'session_closed') throw conflict('La caja se cerró, abre una nueva para vender');

  const saved = await findSaleRowByUuid(db, body.clientUuid);
  return respondWithSale(c, saved!, result === 'created' ? 201 : 200);
});

async function saleFilters(c: Context<AppEnv>, scope: number | null): Promise<{ where: string; params: Array<string | number> }> {
  const requested = optionalIdQuery(c, 'locationId');
  if (scope !== null && requested !== undefined) assertLocationInScope(scope, requested);
  const locationId = scope ?? requested;
  const sessionId = optionalIdQuery(c, 'sessionId');
  const days = utcDayConditions('s.created_at', parseOptionalDays(c));

  const conditions = [...days.conditions];
  const params: Array<string | number> = [...days.params];
  if (locationId !== undefined) {
    conditions.push('s.location_id = ?');
    params.push(locationId);
  }
  if (sessionId !== undefined) {
    conditions.push('s.session_id = ?');
    params.push(sessionId);
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

saleRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const { page, pageSize } = parsePagination(c);
  const { where, params } = await saleFilters(c, await sellerLocationId(db, c.get('user')));
  const [count, { results }] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM sales s ${where}`).bind(...params).first<{ total: number }>(),
    db
      .prepare(`${SALE_SELECT} ${where} ORDER BY s.created_at DESC, s.id DESC LIMIT ? OFFSET ?`)
      .bind(...params, pageSize, (page - 1) * pageSize)
      .all<SaleRow>(),
  ]);
  const body: PaginatedResult<Sale> = {
    items: results.map(mapSale),
    page,
    pageSize,
    total: count?.total ?? 0,
  };
  return c.json(body);
});

async function loadSaleInScope(db: D1Database, id: number, scope: number | null): Promise<SaleRow> {
  const row = await findSaleRow(db, id);
  if (!row) throw notFound('Venta no encontrada');
  assertLocationInScope(scope, row.location_id);
  return row;
}

saleRoutes.get('/:id', async (c) => {
  const db = c.env.DB;
  const row = await loadSaleInScope(db, requireIdParam(c), await sellerLocationId(db, c.get('user')));
  return respondWithSale(c, row, 200);
});

/**
 * Anular: con motivo, nunca borra. Un seller solo anula ventas de la caja
 * ABIERTA de su puesto; un admin, cualquiera (el snapshot de una caja cerrada
 * no cambia). La regla vive en el UPDATE (sin carrera con el cierre) y el
 * movimiento `sale_void` va en el mismo batch.
 */
saleRoutes.post('/:id/void', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, voidSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);
  const current = await loadSaleInScope(db, id, scope);
  if (current.voided_at) throw conflict('La venta ya está anulada');

  const [update] = await db.batch([
    db
      .prepare(
        `UPDATE sales SET voided_at = datetime('now'), voided_by = ?1, void_reason = ?2
          WHERE id = ?3 AND voided_at IS NULL
            AND (?4 = 1 OR EXISTS (SELECT 1 FROM cash_sessions cs WHERE cs.id = sales.session_id AND cs.closed_at IS NULL))`,
      )
      .bind(user.id, body.reason, id, scope === null ? 1 : 0),
    saleVoidMovementsStatement(db, id, user.id),
  ]);
  const after = (await findSaleRow(db, id))!;
  if (update!.meta.changes === 0) {
    if (after.voided_at) throw conflict('La venta ya está anulada');
    throw forbidden('Solo puedes anular ventas de tu caja abierta');
  }
  return respondWithSale(c, after, 200);
});
