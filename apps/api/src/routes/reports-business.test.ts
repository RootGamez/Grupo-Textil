import { beforeAll, describe, expect, it } from 'vitest';
import {
  todayLocal,
  type DiscountBySellerRow,
  type ExpensesByCategoryReport,
  type LocationReportRow,
  type NegativeStockRow,
  type OrderDetail,
  type ReceivablesReport,
  type ReportSummary,
  type SalesByHourRow,
  type SalesByPaymentRow,
  type TimeseriesReport,
  type TopProductsReport,
} from '@fa/shared';
import { api, createProduct, createWorld, openCash, type TestProduct, type World } from '../../test/ops/fixtures';
import type { TodayReport } from './reports';

/**
 * Un mundo con: ventas (una con regateo, una anulada), un pedido con dos
 * abonos (uno anulado) y un gasto. Los reportes se consultan con `locationId`
 * del mundo para aislarlos de los demás tests.
 */
describe('routes/reports', () => {
  let w: World;
  let polo: TestProduct;
  const today = todayLocal();

  beforeAll(async () => {
    w = await createWorld();
    polo = await createProduct([['M', 'Blanco']]); // 1→25.00
    await openCash(w.seller.token, 0);
    const sell = (method: string, qty: number, unitPriceCents?: number) =>
      api<{ id: number }>('/sales', {
        token: w.seller.token,
        method: 'POST',
        body: {
          clientUuid: crypto.randomUUID(),
          paymentMethod: method,
          lines: [{ kind: 'product', variantId: polo.variantIds[0], quantity: qty, ...(unitPriceCents ? { unitPriceCents } : {}) }],
        },
      });
    await sell('efectivo', 2, 2_200); // 4400, descuento 600
    await sell('yape', 1); // 2500
    const gone = await sell('yape', 4); // se anula
    await api(`/sales/${gone.body.id}/void`, { token: w.seller.token, method: 'POST', body: { reason: 'prueba' } });

    const order = await api<OrderDetail>('/orders', {
      token: w.seller.token,
      method: 'POST',
      body: {
        clientUuid: crypto.randomUUID(),
        customerName: 'Equipo FC',
        dueDate: '2020-01-01',
        lines: [{ kind: 'custom', description: 'Camisetas', quantity: 1, unitPriceCents: 20_000 }],
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 5_000, paymentMethod: 'yape' },
      },
    });
    const second = await api<OrderDetail>(`/orders/${order.body.id}/payments`, {
      token: w.seller.token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), amountCents: 3_000, paymentMethod: 'efectivo' },
    });
    await api(`/orders/${order.body.id}/payments`, {
      token: w.seller.token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), amountCents: 1_000, paymentMethod: 'efectivo' },
    }).then((r) => api(`/order-payments/${(r.body as OrderDetail).payments[2]!.id}/void`, { token: w.seller.token, method: 'POST', body: { reason: 'error' } }));
    expect(second.status).toBe(201);
    await api('/expenses', {
      token: w.admin.token,
      method: 'POST',
      body: { date: today, amountCents: 1_000, categoryId: 1, locationId: w.loc.id, paymentMethod: 'yape' },
    });
  });

  const get = <T>(path: string, token = w.admin.token) =>
    api<T>(`${path}${path.includes('?') ? '&' : '?'}locationId=${w.loc.id}&from=${today}&to=${today}`, { token });

  it('solo owner/admin: el seller recibe 403 y el anónimo 401', async () => {
    for (const path of ['summary', 'timeseries', 'top-products', 'by-location', 'discounts-by-seller', 'receivables', 'by-payment', 'by-hour', 'expenses-by-category', 'negative-stock']) {
      expect((await api(`/reports/${path}`, { token: w.seller.token })).status, path).toBe(403);
      expect((await api(`/reports/${path}`)).status, path).toBe(401);
    }
  });

  it('summary: ingresos = ventas + abonos no anulados, sin doble conteo; utilidad y regateo', async () => {
    const { status, body } = await get<ReportSummary>('/reports/summary');
    expect(status).toBe(200);
    expect(body.current).toMatchObject({
      salesCents: 6_900,
      orderPaymentsCents: 8_000,
      incomeCents: 14_900,
      expensesCents: 1_000,
      profitCents: 13_900,
      salesCount: 2,
      averageTicketCents: 3_450,
      discountCents: 600,
    });
    expect(body.previous.incomeCents).toBe(0);
    expect(body.deltaPct.income).toBeNull();
    expect(body.range).toEqual({ from: today, to: today });
  });

  it('timeseries: un punto por día con ingresos y gastos', async () => {
    const { body } = await get<TimeseriesReport>('/reports/timeseries');
    expect(body.granularity).toBe('day');
    expect(body.points).toEqual([{ bucket: today, incomeCents: 14_900, expensesCents: 1_000 }]);
    expect((await get('/reports/timeseries?granularity=year')).status).toBe(400);
  });

  it('top-products: solo ventas no anuladas, con descuento por línea', async () => {
    const { body } = await get<TopProductsReport>('/reports/top-products');
    expect(body.byQuantity).toHaveLength(1);
    expect(body.byQuantity[0]).toMatchObject({ description: polo.name, variantLabel: 'M / Blanco', quantity: 3, totalCents: 6_900, discountCents: 600 });
    expect(body.byAmount[0]!.description).toBe(polo.name);
  });

  it('by-location: ventas y abonos por puesto', async () => {
    const { body } = await get<LocationReportRow[]>('/reports/by-location');
    expect(body).toEqual([
      { locationId: w.loc.id, name: `Puesto ${w.loc.series}`, salesCount: 2, salesCents: 6_900, orderPaymentsCents: 8_000, incomeCents: 14_900, discountCents: 600 },
    ]);
    const all = await api<LocationReportRow[]>(`/reports/by-location?from=${today}&to=${today}`, { token: w.admin.token });
    expect(all.body.length).toBeGreaterThanOrEqual(3);
  });

  it('discounts-by-seller: regateo por vendedor con porcentaje', async () => {
    const { body } = await get<DiscountBySellerRow[]>('/reports/discounts-by-seller');
    expect(body).toEqual([
      { userId: w.seller.id, name: 'Test seller', salesCount: 2, listTotalCents: 7_500, totalCents: 6_900, discountCents: 600, discountPct: 8 },
    ]);
  });

  it('receivables: pedidos abiertos con saldo y vencidos', async () => {
    const { body } = await api<ReceivablesReport>(`/reports/receivables?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(body).toEqual({ ordersCount: 1, balanceCents: 12_000, overdueCount: 1 });
  });

  it('by-payment: ventas + abonos por método; by-hour: 24 horas que suman las ventas', async () => {
    const pay = await get<SalesByPaymentRow[]>('/reports/by-payment');
    const byKey = Object.fromEntries(pay.body.map((r) => [r.paymentMethod, r]));
    expect(byKey.efectivo).toMatchObject({ count: 2, totalCents: 4_400 + 3_000, label: 'Efectivo' });
    expect(byKey.yape).toMatchObject({ count: 2, totalCents: 2_500 + 5_000 });

    const hours = await get<SalesByHourRow[]>('/reports/by-hour');
    expect(hours.body).toHaveLength(24);
    expect(hours.body.reduce((n, r) => n + r.salesCount, 0)).toBe(2);
    expect(hours.body.reduce((n, r) => n + r.totalCents, 0)).toBe(6_900);
  });

  it('expenses-by-category y negative-stock', async () => {
    const exp = await get<ExpensesByCategoryReport>('/reports/expenses-by-category');
    expect(exp.body.totalCents).toBe(1_000);
    expect(exp.body.rows[0]).toMatchObject({ categoryId: 1, name: 'Telas', totalCents: 1_000, directCents: 1_000 });

    const neg = await api<NegativeStockRow[]>(`/reports/negative-stock?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(neg.body).toEqual([{ variantId: polo.variantIds[0], locationId: w.loc.id, productName: polo.name, variantLabel: 'M / Blanco', quantity: -3 }]);
  });

  it('today: el seller ve los ingresos del día de su puesto (sin gastos); no el de otros', async () => {
    const mine = await api<TodayReport>('/reports/today', { token: w.seller.token });
    expect(mine.status).toBe(200);
    expect(mine.body).toMatchObject({ date: today, locationId: w.loc.id, incomeCents: 14_900, salesCount: 2, orderPaymentsCents: 8_000 });
    expect(mine.body).not.toHaveProperty('expensesCents');
    expect((await api(`/reports/today?locationId=${w.other.id}`, { token: w.seller.token })).status).toBe(403);
    const other = await api<TodayReport>('/reports/today', { token: w.sellerOther.token });
    expect(other.body.incomeCents).toBe(0);
    const admin = await api<TodayReport>(`/reports/today?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(admin.body.incomeCents).toBe(14_900);
  });

  it('valida el rango: from > to y fechas inválidas dan 400', async () => {
    expect((await api('/reports/summary?from=2026-02-02&to=2026-02-01', { token: w.admin.token })).status).toBe(400);
    expect((await api('/reports/summary?from=2026-02-30', { token: w.admin.token })).status).toBe(400);
  });
});
