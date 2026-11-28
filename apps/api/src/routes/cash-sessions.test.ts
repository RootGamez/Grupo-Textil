import { beforeAll, describe, expect, it } from 'vitest';
import type { CashSessionDetail, PaginatedResult, CashSession, SaleDetail, OrderDetail } from '@fa/shared';
import { api, createProduct, createWorld, openCash, type TestProduct, type World } from '../../test/ops/fixtures';

describe('routes/cash-sessions', () => {
  let w: World;
  let product: TestProduct;

  beforeAll(async () => {
    w = await createWorld();
    product = await createProduct();
  });

  it('exige sesión (401)', async () => {
    expect((await api('/cash-sessions/current')).status).toBe(401);
  });

  it('un seller abre la caja de SU puesto y solo una por puesto (409)', async () => {
    const id = await openCash(w.seller.token, 5_000);
    const detail = await api<CashSessionDetail>('/cash-sessions/current', { token: w.seller.token });
    expect(detail.body).toMatchObject({ id, locationId: w.loc.id, openingCashCents: 5_000, closedAt: null });
    expect(detail.body.summary).toMatchObject({ expectedCashCents: 5_000, incomeCents: 0 });

    const again = await api<{ error: string }>('/cash-sessions', {
      token: w.seller2.token,
      method: 'POST',
      body: { openingCashCents: 0 },
    });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('Ya hay una caja abierta en este puesto');
  });

  it('el seller no puede abrir en otro puesto (403); el admin debe indicar el puesto (400)', async () => {
    const other = await api('/cash-sessions', {
      token: w.sellerOther.token,
      method: 'POST',
      body: { openingCashCents: 0, locationId: w.loc.id },
    });
    expect(other.status).toBe(403);
    const noLoc = await api('/cash-sessions', { token: w.admin.token, method: 'POST', body: { openingCashCents: 0 } });
    expect(noLoc.status).toBe(400);
  });

  it('el seller de otro puesto no ve ni cierra la caja ajena (403)', async () => {
    const current = await api<CashSessionDetail>('/cash-sessions/current', { token: w.seller.token });
    const peek = await api(`/cash-sessions/${current.body.id}`, { token: w.sellerOther.token });
    expect(peek.status).toBe(403);
    const close = await api(`/cash-sessions/${current.body.id}/close`, { token: w.sellerOther.token, method: 'POST', body: {} });
    expect(close.status).toBe(403);
  });

  it('efectivo esperado = apertura + ventas y abonos en efectivo − gastos de caja; ignora anuladas y otros métodos', async () => {
    const world = await createWorld();
    const sessionId = await openCash(world.seller.token, 10_000);
    const sell = (method: string, qty: number) =>
      api<SaleDetail>('/sales', {
        token: world.seller.token,
        method: 'POST',
        body: {
          clientUuid: crypto.randomUUID(),
          paymentMethod: method,
          lines: [{ kind: 'product', variantId: product.variantIds[0], quantity: qty }],
        },
      });
    await sell('efectivo', 2); // 2 × 2500 = 5000
    await sell('yape', 1); // 2500, no es efectivo
    const voided = await sell('efectivo', 1); // 2500, se anula
    await api(`/sales/${voided.body.id}/void`, { token: world.seller.token, method: 'POST', body: { reason: 'error' } });

    const order = await api<OrderDetail>('/orders', {
      token: world.seller.token,
      method: 'POST',
      body: {
        clientUuid: crypto.randomUUID(),
        customerName: 'Colegio X',
        lines: [{ kind: 'custom', description: 'Uniformes', quantity: 1, unitPriceCents: 20_000 }],
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 4_000, paymentMethod: 'efectivo' },
      },
    });
    expect(order.status).toBe(201);
    await api('/expenses', {
      token: world.admin.token,
      method: 'POST',
      body: {
        date: '2026-01-10',
        amountCents: 1_500,
        categoryId: 1,
        locationId: world.loc.id,
        paymentMethod: 'efectivo',
        paidFromRegister: true,
      },
    });

    const live = await api<CashSessionDetail>(`/cash-sessions/${sessionId}`, { token: world.seller.token });
    expect(live.body.summary).toMatchObject({
      salesCount: 2,
      voidedSalesCount: 1,
      salesTotalCents: 7_500,
      orderPaymentsCents: 4_000,
      incomeCents: 11_500,
      cashExpensesCents: 1_500,
      // 10000 + 5000 + 4000 − 1500
      expectedCashCents: 17_500,
    });
  });

  it('cierra cuadrando: guarda snapshot inmutable con la diferencia; luego se puede abrir otra caja', async () => {
    const world = await createWorld();
    const sessionId = await openCash(world.seller.token, 1_000);
    const closed = await api<CashSessionDetail>(`/cash-sessions/${sessionId}/close`, {
      token: world.seller.token,
      method: 'POST',
      body: { reconcile: true, countedCashCents: 900 },
    });
    expect(closed.status).toBe(200);
    expect(closed.body.closeSnapshot).toMatchObject({ reconciled: true, expectedCashCents: 1_000, differenceCents: -100 });
    expect(closed.body.expectedCashCents).toBe(1_000);
    expect(closed.body.countedCashCents).toBe(900);

    const twice = await api(`/cash-sessions/${sessionId}/close`, { token: world.seller.token, method: 'POST', body: {} });
    expect(twice.status).toBe(409);
    expect(await openCash(world.seller.token)).toBeGreaterThan(sessionId);
  });

  it('cierre sin cuadrar no guarda esperado; reconcile exige el conteo (400)', async () => {
    const world = await createWorld();
    const sessionId = await openCash(world.seller.token);
    const bad = await api(`/cash-sessions/${sessionId}/close`, {
      token: world.seller.token,
      method: 'POST',
      body: { reconcile: true },
    });
    expect(bad.status).toBe(400);
    const ok = await api<CashSessionDetail>(`/cash-sessions/${sessionId}/close`, {
      token: world.seller.token,
      method: 'POST',
      body: {},
    });
    expect(ok.body.closeSnapshot).toMatchObject({ reconciled: false });
    expect(ok.body.expectedCashCents).toBeNull();
  });

  it('lista el historial del puesto con paginación y rango de días', async () => {
    const list = await api<PaginatedResult<CashSession>>(`/cash-sessions?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(list.body.total).toBeGreaterThanOrEqual(1);
    expect(list.body.items.every((s) => s.locationId === w.loc.id)).toBe(true);
    const future = await api<PaginatedResult<CashSession>>(`/cash-sessions?locationId=${w.loc.id}&from=2999-01-01`, {
      token: w.admin.token,
    });
    expect(future.body.total).toBe(0);
  });
});
