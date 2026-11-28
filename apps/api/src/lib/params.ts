import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { badRequest } from './http-error';

/**
 * Parsea un entero positivo desde un valor de query/param string potencialmente
 * indefinido o inválido (ej. "abc", "-3", "1.5"). Un `Number()` crudo sobre
 * ese valor llega a D1 como NaN y produce un 500 en vez de degradar con
 * gracia; acá cualquier valor no-entero/no-positivo/no-finito cae al fallback.
 */
export function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) return fallback;
  return parsed;
}

/**
 * Exige que el :id (u otro param con nombre) de la ruta sea un entero
 * positivo. Sin esto, un id como "abc" llega a D1 como NaN y produce un 500
 * genérico en vez de un 400 explícito.
 */
export function requireIdParam(c: Context<AppEnv>, name = 'id'): number {
  const raw = c.req.param(name);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest(`${name} inválido`);
  }
  return parsed;
}

/**
 * Tope de `?pageSize`. Ojo: `hydrateSales` (sale-queries.ts) hace `IN (?, ...)`
 * con los ids de una página y D1 admite como máximo 100 variables por consulta;
 * por eso trocea en lotes de `HYDRATE_CHUNK_SIZE`. Si subes este valor, la
 * hidratación sigue funcionando (más lotes), pero revisa el costo en consultas.
 */
export const PAGE_SIZE_MAX = 100;

/** `?page` y `?pageSize` saneados (página ≥ 1, tamaño entre 1 y 100). */
export function parsePagination(c: Context<AppEnv>, defaultPageSize = 24): { page: number; pageSize: number } {
  return {
    page: Math.max(1, parsePositiveInt(c.req.query('page'), 1)),
    pageSize: Math.min(PAGE_SIZE_MAX, Math.max(1, parsePositiveInt(c.req.query('pageSize'), defaultPageSize))),
  };
}

/** Query param opcional que debe ser un id entero positivo (400 si viene y es inválido). */
export function optionalIdQuery(c: Context<AppEnv>, name: string): number | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) throw badRequest(`${name} inválido`);
  return parsed;
}

/** Query param opcional restringido a una lista cerrada de valores (400 si no está en la lista). */
export function optionalEnumQuery<T extends string>(
  c: Context<AppEnv>,
  name: string,
  allowed: readonly T[],
): T | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw === '') return undefined;
  const found = allowed.find((value) => value === raw);
  if (!found) throw badRequest(`${name} inválido`);
  return found;
}

/** Texto de búsqueda saneado: recortado, acotado y con los comodines de LIKE escapados. */
export function likePattern(raw: string | undefined, maxLength = 80): string | null {
  const text = raw?.trim().slice(0, maxLength);
  if (!text) return null;
  // Escapa \ % _ con backslash (las consultas usan ESCAPE '\').
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
