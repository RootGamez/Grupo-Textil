import { Hono } from 'hono';
import {
  closeSessionSchema,
  openSessionSchema,
  type CashSession,
  type CashSessionDetail,
  type PaginatedResult,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { mapCashSession, parseCloseSnapshot, type CashSessionRow } from '../db/opsRows';
import { conflict, notFound } from '../lib/http-error';
import { parseBody } from '../lib/validate';
import { parsePagination, requireIdParam } from '../lib/params';
import { optionalIdQuery, parseOptionalDays, utcDayConditions } from '../lib/period';
import { closeCashSession } from '../lib/session-close';
import { assertLocationInScope, findOpenSession, resolveLocationId, sellerLocationId } from '../lib/session-access';
import { computeSessionSummary } from '../lib/session-summary';
import { requireAuth } from '../middleware/auth';

/** Caja por puesto: un seller opera la de SU puesto; owner/admin la de cualquiera (con `locationId`). */
export const cashSessionRoutes = new Hono<AppEnv>();
cashSessionRoutes.use('*', requireAuth);

const ALREADY_OPEN = 'Ya hay una caja abierta en este puesto';

type SessionNames = Pick<CashSessionRow, 'opened_by_name' | 'closed_by_name'>;
/** Nombres de quien abrió y de quien cerró la caja (subconsultas por clave, sin N+1). */
const SESSION_NAMES_SQL = `(SELECT u.name FROM users u WHERE u.id = s.opened_by) AS opened_by_name,
       (SELECT u.name FROM users u WHERE u.id = s.closed_by) AS closed_by_name`;

/** Sesión + resumen: el snapshot congelado si está cerrada, el cálculo en vivo si está abierta. */
async function toDetail(db: D1Database, row: CashSessionRow): Promise<CashSessionDetail> {
  const closeSnapshot = parseCloseSnapshot(row);
  const [summary, names] = await Promise.all([
    closeSnapshot ?? computeSessionSummary(db, row),
    db.prepare(`SELECT ${SESSION_NAMES_SQL} FROM cash_sessions s WHERE s.id = ?`).bind(row.id).first<SessionNames>(),
  ]);
  return { ...mapCashSession({ ...row, ...names }), summary, closeSnapshot };
}

async function loadSessionInScope(db: D1Database, id: number, scope: number | null): Promise<CashSessionRow> {
  const row = await db.prepare('SELECT * FROM cash_sessions WHERE id = ?').bind(id).first<CashSessionRow>();
  if (!row) throw notFound('Sesión de caja no encontrada');
  assertLocationInScope(scope, row.location_id);
  return row;
}

cashSessionRoutes.get('/current', async (c) => {
  const db = c.env.DB;
  const locationId = await resolveLocationId(db, c.get('user'), optionalIdQuery(c, 'locationId'));
  const open = await findOpenSession(db, locationId);
  return c.json(open ? await toDetail(db, open) : null);
});

cashSessionRoutes.post('/', async (c) => {
  const body = await parseBody(c, openSessionSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const locationId = await resolveLocationId(db, user, body.locationId);
  if (await findOpenSession(db, locationId)) throw conflict(ALREADY_OPEN);
  try {
    const row = await db
      .prepare(
        'INSERT INTO cash_sessions (location_id, opened_by, opening_cash_cents, notes) VALUES (?, ?, ?, ?) RETURNING *',
      )
      .bind(locationId, user.id, body.openingCashCents, body.notes)
      .first<CashSessionRow>();
    return c.json(await toDetail(db, row!), 201);
  } catch (err) {
    // El índice único parcial es el árbitro final si dos celulares abren a la vez.
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) throw conflict(ALREADY_OPEN);
    throw err;
  }
});

cashSessionRoutes.post('/:id/close', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, closeSessionSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const session = await loadSessionInScope(db, id, await sellerLocationId(db, user));
  if (session.closed_at) throw conflict('La caja ya está cerrada');

  const closed = await closeCashSession(db, session, {
    countedCashCents: body.reconcile ? (body.countedCashCents ?? null) : null,
    notes: body.notes,
    closedBy: user.id,
  });
  return c.json(await toDetail(db, closed));
});

cashSessionRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const { page, pageSize } = parsePagination(c);
  const scope = await sellerLocationId(db, c.get('user'));
  const requested = optionalIdQuery(c, 'locationId');
  if (scope !== null && requested !== undefined) assertLocationInScope(scope, requested);
  const locationId = scope ?? requested;

  const days = utcDayConditions('opened_at', parseOptionalDays(c));
  const conditions = [...(locationId === undefined ? [] : ['location_id = ?']), ...days.conditions];
  const params = [...(locationId === undefined ? [] : [locationId]), ...days.params];
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [count, { results }] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM cash_sessions ${where}`).bind(...params).first<{ total: number }>(),
    db
      .prepare(`SELECT s.*, ${SESSION_NAMES_SQL} FROM cash_sessions s ${where} ORDER BY s.opened_at DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(...params, pageSize, (page - 1) * pageSize)
      .all<CashSessionRow>(),
  ]);
  const body: PaginatedResult<CashSession> = {
    items: results.map(mapCashSession),
    page,
    pageSize,
    total: count?.total ?? 0,
  };
  return c.json(body);
});

cashSessionRoutes.get('/:id', async (c) => {
  const db = c.env.DB;
  const row = await loadSessionInScope(db, requireIdParam(c), await sellerLocationId(db, c.get('user')));
  return c.json(await toDetail(db, row));
});
