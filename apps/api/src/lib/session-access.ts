import { isAdminRole } from '@fa/shared';
import type { AuthUser } from '../env';
import type { CashSessionRow } from '../db/opsRows';
import { badRequest, forbidden } from './http-error';

/**
 * Alcance por puesto. `AuthUser` (JWT) no trae el puesto: se lee de `users`
 * (fuente de verdad). Un seller opera siempre en SU puesto; owner/admin en todos.
 */

/** Puesto del seller (siempre existe por el CHECK de `users`); `null` para owner/admin. */
export async function sellerLocationId(db: D1Database, user: AuthUser): Promise<number | null> {
  if (isAdminRole(user.role)) return null;
  const row = await db
    .prepare('SELECT location_id FROM users WHERE id = ?')
    .bind(user.id)
    .first<{ location_id: number | null }>();
  if (row?.location_id == null) throw forbidden('Tu usuario no tiene un puesto asignado');
  return row.location_id;
}

/** 403 si el seller (`scope` ≠ null) intenta tocar un puesto distinto al suyo. */
export function assertLocationInScope(scope: number | null, locationId: number): void {
  if (scope !== null && scope !== locationId) throw forbidden('Solo puedes operar en tu puesto');
}

async function assertActiveLocation(db: D1Database, locationId: number): Promise<void> {
  const row = await db
    .prepare('SELECT id FROM locations WHERE id = ? AND is_active = 1')
    .bind(locationId)
    .first();
  if (!row) throw badRequest('El puesto no existe o está inactivo');
}

/**
 * Puesto donde se opera: el del seller (si manda otro, 403) o el que indica el
 * admin (obligatorio). Siempre debe existir y estar activo.
 */
export async function resolveLocationId(
  db: D1Database,
  user: AuthUser,
  requested: number | undefined,
): Promise<number> {
  const scope = await sellerLocationId(db, user);
  if (scope !== null && requested !== undefined) assertLocationInScope(scope, requested);
  const locationId = scope ?? requested;
  if (locationId === undefined) throw badRequest('Indica el puesto (locationId)');
  await assertActiveLocation(db, locationId);
  return locationId;
}

export async function findOpenSession(db: D1Database, locationId: number): Promise<CashSessionRow | null> {
  return db
    .prepare('SELECT * FROM cash_sessions WHERE location_id = ? AND closed_at IS NULL')
    .bind(locationId)
    .first<CashSessionRow>();
}
