import { Hono } from 'hono';
import { isAdminRole, locationSchema, locationUpdateSchema, type Location, type LocationUpdateInput } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapLocation, type LocationRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { conflict, notFound } from '../lib/http-error';
import { requireIdParam } from '../lib/params';
import { assertSlugFree, resolveCreateSlug } from '../lib/slug';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/**
 * Puestos de venta. Lectura: cualquier usuario logueado (el seller ve solo el
 * suyo). Alta/edición: admin y owner. No hay DELETE: tienen historial (ventas,
 * cajas, movimientos), así que se desactivan con `isActive: false`.
 */
export const locationRoutes = new Hono<AppEnv>();
locationRoutes.use('*', requireAuth);

async function loadLocation(db: D1Database, id: number): Promise<LocationRow> {
  const row = await db.prepare('SELECT * FROM locations WHERE id = ?').bind(id).first<LocationRow>();
  if (!row) throw notFound('Puesto no encontrado');
  return row;
}

locationRoutes.get('/', async (c) => {
  const user = c.get('user');
  const scoped = !isAdminRole(user.role);
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM locations ${scoped ? 'WHERE id = ?' : ''} ORDER BY display_order ASC, id ASC`,
  )
    .bind(...(scoped ? [user.locationId ?? 0] : []))
    .all<LocationRow>();
  return c.json<Location[]>(results.map(mapLocation));
});

locationRoutes.post('/', requireAdmin, async (c) => {
  const body = await parseBody(c, locationSchema);
  const db = c.env.DB;
  const slug = await resolveCreateSlug(db, 'locations', body.slug, body.name);
  const series = await db.prepare('SELECT id FROM locations WHERE receipt_series = ?').bind(body.receiptSeries).first();
  if (series) throw conflict('Ya existe un puesto con esa serie de nota de venta');

  const row = await db
    .prepare(
      `INSERT INTO locations (slug, name, kind, address, phone, receipt_series, display_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    )
    .bind(slug, body.name, body.kind, body.address, body.phone, body.receiptSeries, body.displayOrder, Number(body.isActive))
    .first<LocationRow>();
  return c.json<Location>(mapLocation(row!), 201);
});

/** Reglas que dependen del historial del puesto (correlativo, serie, caja abierta). */
async function assertLocationChangeAllowed(
  db: D1Database,
  current: LocationRow,
  body: LocationUpdateInput,
): Promise<void> {
  if (body.slug !== undefined) await assertSlugFree(db, 'locations', body.slug, current.id);
  const issued = await db
    .prepare('SELECT COUNT(*) AS n, COALESCE(MAX(receipt_seq), 0) AS last FROM sales WHERE location_id = ?')
    .bind(current.id)
    .first<{ n: number; last: number }>();

  if (body.receiptSeries !== undefined && body.receiptSeries !== current.receipt_series) {
    if (issued && issued.n > 0) throw conflict('No se puede cambiar la serie de un puesto que ya emitió notas de venta');
    const taken = await db.prepare('SELECT id FROM locations WHERE receipt_series = ?').bind(body.receiptSeries).first();
    if (taken) throw conflict('Ya existe un puesto con esa serie de nota de venta');
  }
  if (body.receiptNextNumber !== undefined && issued && body.receiptNextNumber <= issued.last) {
    throw conflict(`El próximo correlativo debe ser mayor al último emitido (${issued.last})`);
  }
  if (body.isActive === false) {
    const open = await db
      .prepare('SELECT id FROM cash_sessions WHERE location_id = ? AND closed_at IS NULL')
      .bind(current.id)
      .first();
    if (open) throw conflict('Cierra la caja del puesto antes de desactivarlo');
  }
}

locationRoutes.patch('/:id', requireAdmin, async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, locationUpdateSchema);
  const db = c.env.DB;
  await assertLocationChangeAllowed(db, await loadLocation(db, id), body);

  const row = await buildPatch(db, 'locations', id, {
    slug: body.slug,
    name: body.name,
    kind: body.kind,
    address: body.address,
    phone: body.phone,
    receipt_series: body.receiptSeries,
    receipt_next_number: body.receiptNextNumber,
    display_order: body.displayOrder,
    is_active: body.isActive,
  }).first<LocationRow>();
  return c.json<Location>(mapLocation(row!));
});
