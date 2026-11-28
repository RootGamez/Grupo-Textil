import { Hono } from 'hono';
import { QUOTE_STATUSES, quoteStatusSchema, type PaginatedResult, type QuoteRecord } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapQuote, type QuoteRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { notFound } from '../lib/http-error';
import { optionalEnumQuery, parsePagination, requireIdParam } from '../lib/params';
import { parseBody } from '../lib/validate';

/** Cotizaciones enviadas desde la web (se crean en POST /public/quotes). Admin y owner. */
export const quoteRoutes = new Hono<AppEnv>();
quoteRoutes.use('*', requireAuth, requireAdmin);

quoteRoutes.get('/', async (c) => {
  const status = optionalEnumQuery(c, 'status', QUOTE_STATUSES);
  const { page, pageSize } = parsePagination(c, 25);
  const where = status ? 'WHERE status = ?' : '';
  const binds = status ? [status] : [];

  const total = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM quotes ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM quotes ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, (page - 1) * pageSize)
    .all<QuoteRow>();
  const body: PaginatedResult<QuoteRecord> = {
    items: results.map(mapQuote),
    page,
    pageSize,
    total: total?.total ?? 0,
  };
  return c.json(body);
});

quoteRoutes.get('/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM quotes WHERE id = ?').bind(requireIdParam(c)).first<QuoteRow>();
  if (!row) throw notFound('Cotización no encontrada');
  return c.json<QuoteRecord>(mapQuote(row));
});

quoteRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const { status } = await parseBody(c, quoteStatusSchema);
  const row = await c.env.DB.prepare('UPDATE quotes SET status = ? WHERE id = ? RETURNING *')
    .bind(status, id)
    .first<QuoteRow>();
  if (!row) throw notFound('Cotización no encontrada');
  return c.json<QuoteRecord>(mapQuote(row));
});
