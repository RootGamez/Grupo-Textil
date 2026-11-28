import type { Context } from 'hono';
import { isAdminRole } from '@fa/shared';
import type { AppEnv, AuthUser } from '../env';
import type { LocationRow } from '../db/rows';
import { badRequest, forbidden } from './http-error';

/**
 * Puesto sobre el que opera la request. Un seller usa SIEMPRE el suyo (si manda
 * otro distinto → 403); admin/owner deben indicarlo (`requested`), salvo que
 * `required` sea false y entonces puede ser undefined (listados de todos los puestos).
 */
export function resolveLocationId(user: AuthUser, requested: number | undefined): number {
  if (!isAdminRole(user.role)) {
    if (user.locationId === null) throw forbidden('Tu usuario no tiene un puesto asignado');
    if (requested !== undefined && requested !== user.locationId) {
      throw forbidden('Solo puedes operar en tu puesto');
    }
    return user.locationId;
  }
  if (requested === undefined) throw badRequest('locationId requerido');
  return requested;
}

/** Para lecturas donde admin puede omitir el puesto (= todos) y el seller queda fijado al suyo. */
export function scopeLocationId(user: AuthUser, requested: number | undefined): number | undefined {
  if (!isAdminRole(user.role)) return resolveLocationId(user, requested);
  return requested;
}

/** Puesto existente y activo, o 400. */
export async function requireActiveLocation(db: D1Database, locationId: number): Promise<LocationRow> {
  const row = await db.prepare('SELECT * FROM locations WHERE id = ?').bind(locationId).first<LocationRow>();
  if (!row) throw badRequest('El puesto no existe');
  if (!row.is_active) throw badRequest('El puesto está desactivado');
  return row;
}

export type RouteContext = Context<AppEnv>;
