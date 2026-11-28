import type { Context } from 'hono';
import { isValidLocalDate, localDayRangeUtc } from '@fa/shared';
import type { AppEnv } from '../env';
import { badRequest } from './http-error';

/** `?name=` como id entero positivo; `undefined` si falta; 400 si es inválido. */
export function optionalIdQuery(c: Context<AppEnv>, name: string): number | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw === '') return undefined;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw badRequest(`${name} inválido`);
  return id;
}

/** `?name=YYYY-MM-DD` (día local de Lima); `undefined` si falta; 400 si es inválido. */
export function optionalDayQuery(c: Context<AppEnv>, name: string): string | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw === '') return undefined;
  if (!isValidLocalDate(raw)) throw badRequest(`${name} inválido (formato esperado: YYYY-MM-DD)`);
  return raw;
}

export interface OptionalDayRange {
  from?: string;
  to?: string;
}

/** `?from&to` opcionales (días locales, inclusivos); valida el orden. */
export function parseOptionalDays(c: Context<AppEnv>): OptionalDayRange {
  const from = optionalDayQuery(c, 'from');
  const to = optionalDayQuery(c, 'to');
  if (from && to && from > to) throw badRequest('from no puede ser posterior a to');
  return { from, to };
}

/**
 * Condiciones SQL sobre una columna `created_at`/`opened_at` (UTC) para un
 * rango de días de Lima: `col >= inicio(from)` y `col < fin(to)`.
 */
export function utcDayConditions(
  column: string,
  range: OptionalDayRange,
): { conditions: string[]; params: string[] } {
  const conditions: string[] = [];
  const params: string[] = [];
  if (range.from) {
    conditions.push(`${column} >= ?`);
    params.push(localDayRangeUtc(range.from).fromUtc);
  }
  if (range.to) {
    conditions.push(`${column} < ?`);
    params.push(localDayRangeUtc(range.to).toUtc);
  }
  return { conditions, params };
}
