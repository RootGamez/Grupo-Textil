import type { Context } from 'hono';
import { ORDER_STATUSES, type OrderStatus } from '@fa/shared';
import type { AppEnv } from '../env';
import { escapeLike } from './expense-filters';
import { badRequest } from './http-error';
import { optionalIdQuery, parseOptionalDays, utcDayConditions } from './period';
import { assertLocationInScope } from './session-access';
import { OPEN_STATUSES_SQL } from './sale-order-write';

/** D1 limita los patrones LIKE a 50 bytes: 20 caracteres escapados siempre caben. */
const SEARCH_MAX = 20;

export interface OrderWhere {
  where: string;
  params: Array<string | number>;
}

function parseStatus(raw: string | undefined): OrderStatus | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (!(ORDER_STATUSES as readonly string[]).includes(raw)) throw badRequest('status inválido');
  return raw as OrderStatus;
}

/**
 * Filtros de `GET /orders`: `status`, `open=1` (pending/in_production/ready),
 * `locationId` (un seller queda fijado a SU puesto), `customerId`, `q` (código,
 * cliente o teléfono) y `from`/`to` (día local de creación).
 */
export function buildOrderWhere(c: Context<AppEnv>, scope: number | null): OrderWhere {
  const requested = optionalIdQuery(c, 'locationId');
  if (scope !== null && requested !== undefined) assertLocationInScope(scope, requested);
  const locationId = scope ?? requested;
  const status = parseStatus(c.req.query('status'));
  const customerId = optionalIdQuery(c, 'customerId');
  const search = (c.req.query('q') ?? '').trim().slice(0, SEARCH_MAX);
  const days = utcDayConditions('o.created_at', parseOptionalDays(c));

  const conditions = [...days.conditions];
  const params: Array<string | number> = [...days.params];
  const add = (condition: string, ...values: Array<string | number>): void => {
    conditions.push(condition);
    params.push(...values);
  };
  if (locationId !== undefined) add('o.location_id = ?', locationId);
  if (status) add('o.status = ?', status);
  if (c.req.query('open') === '1') conditions.push(`o.status IN ${OPEN_STATUSES_SQL}`);
  if (customerId !== undefined) add('o.customer_id = ?', customerId);
  if (search) {
    const like = `%${escapeLike(search)}%`;
    add("(o.code LIKE ? ESCAPE '\\' OR o.customer_name LIKE ? ESCAPE '\\' OR o.customer_phone LIKE ? ESCAPE '\\')", like, like, like);
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', params };
}
