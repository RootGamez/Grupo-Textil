import { Hono } from 'hono';
import type { AppEnv } from './env';
import { configureApp, configureErrors } from './app-setup';
import { mountCoreRoutes } from './routes/core';
// Operación (caja, ventas, pedidos, gastos, reportes)
import { ordersRoutes } from './routes/orders';
import { orderPaymentRoutes } from './routes/order-payments';
import { reportRoutes } from './routes/reports';
import { cashSessionRoutes } from './routes/cash-sessions';
import { saleRoutes } from './routes/sales';
import { expenseRoutes } from './routes/expenses';
import { expenseCategoryRoutes } from './routes/expense-categories';

const app = new Hono<AppEnv>().basePath('/api');

configureApp(app);
mountCoreRoutes(app);

app.route('/orders', ordersRoutes);
app.route('/order-payments', orderPaymentRoutes);
app.route('/reports', reportRoutes);
app.route('/cash-sessions', cashSessionRoutes);
app.route('/sales', saleRoutes);
app.route('/expenses', expenseRoutes);
app.route('/expense-categories', expenseCategoryRoutes);

configureErrors(app);

export default app;
