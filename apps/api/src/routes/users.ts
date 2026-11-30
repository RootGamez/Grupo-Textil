import { Hono } from 'hono';
import { createUserSchema, updateUserSchema, type User } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapUser, type UserRow } from '../db/rows';
import { requireAuth, requireRole } from '../middleware/auth';
import { deactivated, deleted } from '../lib/delete-outcome';
import { badRequest, conflict, forbidden, notFound } from '../lib/http-error';
import { hasHistory } from '../lib/history';
import { hashPassword } from '../lib/password';
import { requireIdParam } from '../lib/params';
import { parseBody } from '../lib/validate';

// Toda esta sección es solo-owner: el owner administra usuarios.
export const userRoutes = new Hono<AppEnv>();
userRoutes.use('*', requireAuth, requireRole('owner'));

/** Cualquier huella del usuario en la operación: si existe, se desactiva en vez de borrar. */
const USER_HISTORY_SQL = `SELECT (
    EXISTS (SELECT 1 FROM inventory_movements WHERE user_id = ?)
    OR EXISTS (SELECT 1 FROM sales WHERE created_by = ? OR voided_by = ?)
    OR EXISTS (SELECT 1 FROM orders WHERE created_by = ? OR updated_by = ? OR delivered_by = ? OR cancelled_by = ?)
    OR EXISTS (SELECT 1 FROM order_payments WHERE created_by = ? OR voided_by = ?)
    OR EXISTS (SELECT 1 FROM cash_sessions WHERE opened_by = ? OR closed_by = ?)
    OR EXISTS (SELECT 1 FROM expenses WHERE created_by = ? OR updated_by = ?)
  ) AS has_history`;

/**
 * Guard de "último owner activo", atómico dentro del propio UPDATE/DELETE: el
 * chequeo y la escritura son una sola sentencia, así que dos requests
 * concurrentes no pueden dejar 0 owners (check-then-act, TOCTOU). Parámetros:
 * (rol resultante, activo resultante, id).
 */
const LAST_OWNER_GUARD = `(role != 'owner'
  OR (? = 'owner' AND ? = 1)
  OR EXISTS (SELECT 1 FROM users other WHERE other.role = 'owner' AND other.is_active = 1 AND other.id != ?))`;

/** Para baja/borrado: un owner solo se retira si queda OTRO owner activo. Parámetro: id. */
const OTHER_OWNER_GUARD = `(role != 'owner'
  OR EXISTS (SELECT 1 FROM users other WHERE other.role = 'owner' AND other.is_active = 1 AND other.id != ?))`;

async function requireUser(db: D1Database, id: number): Promise<UserRow> {
  const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
  if (!row) throw notFound('Usuario no encontrado');
  return row;
}

/** El puesto asignado debe existir y estar activo (un seller sin puesto válido no podría operar). */
async function assertLocationUsable(db: D1Database, locationId: number | null): Promise<void> {
  if (locationId === null) return;
  const row = await db
    .prepare('SELECT is_active FROM locations WHERE id = ?')
    .bind(locationId)
    .first<{ is_active: number }>();
  if (!row) throw badRequest('locationId: el puesto no existe');
  if (!row.is_active) throw badRequest('locationId: el puesto está desactivado');
}

userRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC, id ASC').all<UserRow>();
  return c.json<User[]>(results.map(mapUser));
});

userRoutes.post('/', async (c) => {
  const body = await parseBody(c, createUserSchema);
  const email = body.email.toLowerCase();
  const db = c.env.DB;

  const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) throw conflict('Ya existe un usuario con ese email');
  await assertLocationUsable(db, body.locationId);

  const passwordHash = await hashPassword(body.password);
  const row = await db
    .prepare(
      'INSERT INTO users (email, password_hash, name, role, location_id) VALUES (?, ?, ?, ?, ?) RETURNING *',
    )
    .bind(email, passwordHash, body.name, body.role, body.locationId)
    .first<UserRow>();
  return c.json<User>(mapUser(row!), 201);
});

userRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, updateUserSchema);
  const db = c.env.DB;
  const current = await requireUser(db, id);

  const role = body.role ?? current.role;
  const locationId = body.locationId !== undefined ? body.locationId : current.location_id;
  const isActive = body.isActive ?? Boolean(current.is_active);
  // updateUserSchema solo ve "seller + locationId null" cuando llegan juntos: acá se revalida contra la fila.
  if (role === 'seller' && locationId === null) throw badRequest('locationId: un vendedor debe tener un puesto asignado');
  if (id === c.get('user').id && !isActive) throw forbidden('No puedes desactivar tu propio usuario');
  await assertLocationUsable(db, locationId);

  // Cambiar contraseña, rol, puesto o estado invalida las sesiones abiertas (token_version + 1).
  const mustRevokeSessions =
    Boolean(body.password) || role !== current.role || locationId !== current.location_id || !isActive;
  const passwordHash = body.password ? await hashPassword(body.password) : current.password_hash;

  const updated = await db
    .prepare(
      `UPDATE users SET name = ?, role = ?, location_id = ?, is_active = ?, password_hash = ?,
              token_version = token_version + ?
        WHERE id = ? AND ${LAST_OWNER_GUARD}
        RETURNING *`,
    )
    .bind(
      body.name ?? current.name,
      role,
      locationId,
      Number(isActive),
      passwordHash,
      mustRevokeSessions ? 1 : 0,
      id,
      role,
      Number(isActive),
      id,
    )
    .first<UserRow>();
  // El id existe (se confirmó arriba): sin fila devuelta, el guard lo bloqueó por ser el último owner activo.
  if (!updated) throw conflict('No se puede degradar ni desactivar al último owner');
  return c.json<User>(mapUser(updated));
});

userRoutes.delete('/:id', async (c) => {
  const id = requireIdParam(c);
  if (c.get('user').id === id) throw forbidden('No puedes eliminar tu propio usuario');
  await requireUser(c.env.DB, id);

  // Con historial no se borra (auditoría): se desactiva y se invalidan sus sesiones.
  const archive = await hasHistory(c.env.DB, USER_HISTORY_SQL, id);
  const guard = OTHER_OWNER_GUARD;
  const statement = archive
    ? `UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE id = ? AND ${guard}`
    : `DELETE FROM users WHERE id = ? AND ${guard}`;
  const result = await c.env.DB.prepare(statement).bind(id, id).run();

  if (result.meta.changes === 0) throw conflict('No se puede eliminar al último owner');
  return archive ? deactivated(c) : deleted(c);
});
