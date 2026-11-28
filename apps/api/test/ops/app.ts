import { Hono } from 'hono';
import type { AppEnv } from '../../src/env';
import { HttpError } from '../../src/lib/http-error';
import { cashSessionRoutes } from '../../src/routes/cash-sessions';
import { expenseCategoryRoutes } from '../../src/routes/expense-categories';
import { expenseRoutes } from '../../src/routes/expenses';
import { orderPaymentRoutes } from '../../src/routes/order-payments';
import { ordersRoutes } from '../../src/routes/orders';
import { reportRoutes } from '../../src/routes/reports';
import { saleRoutes } from '../../src/routes/sales';

/**
 * App de prueba SOLO con las rutas de la operación, para no depender de que
 * `src/index.ts` (de otro dueño) compile mientras se reescribe el resto de la
 * API. Replica el `onError` de producción para los mismos códigos de estado.
 */
export const opsApp = new Hono<AppEnv>().basePath('/api');
opsApp.route('/cash-sessions', cashSessionRoutes);
opsApp.route('/sales', saleRoutes);
opsApp.route('/orders', ordersRoutes);
opsApp.route('/order-payments', orderPaymentRoutes);
opsApp.route('/expenses', expenseRoutes);
opsApp.route('/expense-categories', expenseCategoryRoutes);
opsApp.route('/reports', reportRoutes);

opsApp.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
  const message = err instanceof Error ? err.message : '';
  if (message.includes('UNIQUE constraint failed')) return c.json({ error: 'Ya existe un registro con esos datos' }, 409);
  if (message.includes('constraint failed')) return c.json({ error: 'Datos inválidos o referencia inexistente' }, 400);
  return c.json({ error: `Error interno: ${message}` }, 500);
});
