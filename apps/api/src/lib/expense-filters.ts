import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { badRequest } from './http-error';
import { optionalDayQuery, optionalIdQuery } from './period';

export interface ExpenseFilters {
  where: string;
  params: Array<string | number>;
}

const PAYMENT_KEY = /^[a-z][a-z0-9_]{0,31}$/;
/** D1 limita los patrones LIKE a 50 bytes: con escapes y tildes, 20 caracteres siempre caben. */
const SEARCH_MAX = 20;

/** Escapa `\`, `%` y `_` para que el texto buscado se compare literal en un LIKE con ESCAPE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Filtros de `GET /expenses` (siempre excluye borrados): `from`/`to` (día
 * local), `categoryId` (una categoría padre incluye a sus hijas), `locationId`,
 * `paymentMethod` y `q`. Los valores van como parámetros.
 */
export function buildExpenseFilters(c: Context<AppEnv>): ExpenseFilters {
  const from = optionalDayQuery(c, 'from');
  const to = optionalDayQuery(c, 'to');
  if (from && to && from > to) throw badRequest('from no puede ser posterior a to');
  const categoryId = optionalIdQuery(c, 'categoryId');
  const locationId = optionalIdQuery(c, 'locationId');
  const method = c.req.query('paymentMethod');
  if (method !== undefined && method !== '' && !PAYMENT_KEY.test(method)) throw badRequest('paymentMethod inválido');
  const q = (c.req.query('q') ?? '').trim().slice(0, SEARCH_MAX);

  const conditions = ['e.deleted_at IS NULL'];
  const params: Array<string | number> = [];
  const add = (condition: string, ...values: Array<string | number>): void => {
    conditions.push(condition);
    params.push(...values);
  };
  if (from) add('e.date >= ?', from);
  if (to) add('e.date <= ?', to);
  if (categoryId !== undefined) {
    add('(e.category_id = ? OR e.category_id IN (SELECT id FROM expense_categories WHERE parent_id = ?))', categoryId, categoryId);
  }
  if (locationId !== undefined) add('e.location_id = ?', locationId);
  if (method) add('e.payment_method = ?', method);
  if (q) add("e.description LIKE ? ESCAPE '\\'", `%${escapeLike(q)}%`);
  return { where: `WHERE ${conditions.join(' AND ')}`, params };
}
