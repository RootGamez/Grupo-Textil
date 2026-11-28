import { Hono } from 'hono';
import type { PaymentMethod } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapPaymentMethod, type PaymentMethodRow } from '../db/rows';
import { requireAuth } from '../middleware/auth';

/** Métodos de pago activos (selector del POS, abonos y gastos). Cualquier usuario logueado. */
export const paymentMethodRoutes = new Hono<AppEnv>();

paymentMethodRoutes.get('/', requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM payment_methods WHERE is_active = 1 ORDER BY display_order ASC, key ASC',
  ).all<PaymentMethodRow>();
  return c.json<PaymentMethod[]>(results.map(mapPaymentMethod));
});
