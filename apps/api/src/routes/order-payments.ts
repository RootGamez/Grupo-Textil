import { Hono } from 'hono';
import { voidSchema } from '@fa/shared';
import type { AppEnv } from '../env';
import { conflict, forbidden, notFound } from '../lib/http-error';
import { requireIdParam } from '../lib/params';
import { parseBody } from '../lib/validate';
import { findPaymentRow, voidOrderPayment } from '../lib/sale-order-flow';
import { findOrderRow, loadOrderDetail } from '../lib/sale-order-queries';
import { assertLocationInScope, sellerLocationId } from '../lib/session-access';
import { requireAuth } from '../middleware/auth';

/** Se monta en `/api/order-payments`. Los abonos se anulan, nunca se borran. */
export const orderPaymentRoutes = new Hono<AppEnv>();
orderPaymentRoutes.use('*', requireAuth);

/**
 * Anular un abono (con motivo). Un seller solo anula abonos cobrados en su
 * puesto durante su caja abierta; un admin, cualquiera (también al cancelar un
 * pedido para devolver el dinero). Responde el `OrderDetail` ya con el saldo nuevo.
 */
orderPaymentRoutes.post('/:id/void', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, voidSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);

  const payment = await findPaymentRow(db, id);
  if (!payment) throw notFound('Abono no encontrado');
  assertLocationInScope(scope, payment.location_id);
  if (payment.voided_at) throw conflict('El abono ya está anulado');

  if (!(await voidOrderPayment(db, id, user.id, body.reason, scope))) {
    const after = await findPaymentRow(db, id);
    if (after?.voided_at) throw conflict('El abono ya está anulado');
    throw forbidden('Solo puedes anular abonos de tu caja abierta');
  }
  const order = await findOrderRow(db, payment.order_id);
  return c.json(await loadOrderDetail(db, order!));
});
