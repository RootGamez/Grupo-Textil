import { beforeAll, describe, expect, it } from 'vitest';
import { formatOrderCode, type OrderDetail, type OrderSummaryRow, type PaginatedResult } from '@fa/shared';
import {
  api,
  createProduct,
  createWorld,
  movementsOf,
  openCash,
  stockOf,
  type TestProduct,
  type World,
} from '../../test/ops/fixtures';

describe('routes/orders', () => {
  let w: World;
  let polo: TestProduct;

  beforeAll(async () => {
    w = await createWorld();
    polo = await createProduct([['M', 'Blanco']]); // 1→25.00, 12→20.00
    await openCash(w.seller.token);
  });

  const productLine = (quantity: number, unitPriceCents?: number) => ({
    kind: 'product',
    variantId: polo.variantIds[0],
    quantity,
    ...(unitPriceCents === undefined ? {} : { unitPriceCents }),
  });
  const create = (token: string, body: Record<string, unknown> = {}) =>
    api<OrderDetail & { error?: string }>('/orders', {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), customerName: 'Colegio San Martín', lines: [productLine(12)], ...body },
    });
  const pay = (token: string, orderId: number, amountCents: number, paymentMethod = 'yape', extra: object = {}) =>
    api<OrderDetail & { error?: string }>(`/orders/${orderId}/payments`, {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), amountCents, paymentMethod, ...extra },
    });
  const setStatus = (token: string, orderId: number, status: string, reason?: string) =>
    api<OrderDetail & { error?: string }>(`/orders/${orderId}/status`, {
      token,
      method: 'POST',
      body: { status, ...(reason ? { reason } : {}) },
    });

  describe('crear', () => {
    it('numera y codifica; recalcula totales con el precio real; no mueve stock; 401 sin token', async () => {
      expect((await api('/orders', { method: 'POST', body: {} })).status).toBe(401);
      const a = await create(w.seller.token, { lines: [productLine(12, 1_800)], dueDate: '2026-12-24' });
      const b = await create(w.seller.token);
      expect(a.status).toBe(201);
      expect(a.body).toMatchObject({
        status: 'pending',
        locationId: w.loc.id,
        listTotalCents: 24_000,
        totalCents: 21_600,
        paidCents: 0,
        balanceCents: 21_600,
        dueDate: '2026-12-24',
      });
      expect(a.body.code).toBe(formatOrderCode(a.body.number));
      expect(b.body.number).toBeGreaterThan(a.body.number);
      expect(await stockOf(polo.variantIds[0]!, w.loc.id)).toBe(0);
    });

    it('idempotente por clientUuid (200 con el mismo pedido); otro puesto no lo ve', async () => {
      const clientUuid = crypto.randomUUID();
      const first = await create(w.seller.token, { clientUuid });
      const retry = await create(w.seller.token, { clientUuid });
      expect(retry.status).toBe(200);
      expect(retry.body.id).toBe(first.body.id);
      expect((await create(w.sellerOther.token, { clientUuid })).status).toBe(403);
    });

    it('con adelanto en efectivo: abono en la caja abierta, en el mismo batch', async () => {
      const res = await create(w.seller.token, {
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 5_000, paymentMethod: 'efectivo' },
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ paidCents: 5_000, balanceCents: 19_000 });
      expect(res.body.payments[0]).toMatchObject({ locationId: w.loc.id, paymentMethod: 'efectivo' });
      expect(res.body.payments[0]!.cashSessionId).not.toBeNull();
    });

    it('adelanto en efectivo sin caja: 409 y NO se crea el pedido; adelanto mayor al total: 400', async () => {
      const noCash = await create(w.sellerOther.token, {
        clientUuid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 100, paymentMethod: 'efectivo' },
      });
      expect(noCash.status).toBe(409);
      const list = await api<PaginatedResult<OrderSummaryRow>>('/orders', { token: w.sellerOther.token });
      expect(list.body.total).toBe(0);
      const tooMuch = await create(w.seller.token, {
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 999_999, paymentMethod: 'yape' },
      });
      expect(tooMuch.status).toBe(400);
    });

    it('el admin debe indicar el puesto; cliente o cotización inexistentes: 400', async () => {
      expect((await create(w.admin.token)).status).toBe(400);
      expect((await create(w.admin.token, { locationId: w.loc.id })).status).toBe(201);
      expect((await create(w.seller.token, { customerId: 999_999 })).status).toBe(400);
      expect((await create(w.seller.token, { quoteId: 999_999 })).status).toBe(400);
    });
  });

  describe('listar y leer', () => {
    it('open=1 trae pendientes con saldos; status filtra; el seller solo ve su puesto', async () => {
      const world = await createWorld();
      const a = await create(world.seller.token);
      const b = await create(world.seller.token);
      await pay(world.seller.token, a.body.id, 10_000);
      await setStatus(world.seller.token, b.body.id, 'cancelled', 'ya no lo quiere');

      const open = await api<PaginatedResult<OrderSummaryRow>>('/orders?open=1', { token: world.seller.token });
      expect(open.body.items).toHaveLength(1);
      expect(open.body.items[0]).toMatchObject({ id: a.body.id, paidCents: 10_000, balanceCents: 14_000 });
      const cancelled = await api<PaginatedResult<OrderSummaryRow>>('/orders?status=cancelled', { token: world.seller.token });
      expect(cancelled.body.items.map((o) => o.id)).toEqual([b.body.id]);

      expect((await api(`/orders?locationId=${world.other.id}`, { token: world.seller.token })).status).toBe(403);
      const admin = await api<PaginatedResult<OrderSummaryRow>>(`/orders?locationId=${world.loc.id}&q=Colegio`, { token: world.admin.token });
      expect(admin.body.total).toBe(2);
      expect((await api('/orders?status=raro', { token: world.admin.token })).status).toBe(400);
    });

    it('detalle: 404 inexistente, 403 de otro puesto', async () => {
      const order = await create(w.seller.token);
      expect((await api(`/orders/${order.body.id}`, { token: w.sellerOther.token })).status).toBe(403);
      expect((await api('/orders/999999', { token: w.admin.token })).status).toBe(404);
      const detail = await api<OrderDetail>(`/orders/${order.body.id}`, { token: w.seller.token });
      expect(detail.body.items).toHaveLength(1);
    });
  });

  describe('editar', () => {
    it('PATCH cabecera en pedido abierto; cerrado: 409', async () => {
      const order = await create(w.seller.token);
      const patched = await api<OrderDetail>(`/orders/${order.body.id}`, {
        token: w.seller.token,
        method: 'PATCH',
        body: { customerPhone: '987654321', dueDate: null },
      });
      expect(patched.body).toMatchObject({ customerPhone: '987654321', customerName: 'Colegio San Martín', dueDate: null });
      await setStatus(w.seller.token, order.body.id, 'cancelled', 'x');
      const closed = await api(`/orders/${order.body.id}`, { token: w.seller.token, method: 'PATCH', body: { notes: 'tarde' } });
      expect(closed.status).toBe(409);
    });

    it('PUT líneas recalcula totales; el nuevo total no puede ser menor a lo abonado (409)', async () => {
      const order = await create(w.seller.token, { lines: [productLine(1)] }); // 2500
      await pay(w.seller.token, order.body.id, 2_000);
      const put = (lines: unknown[]) =>
        api<OrderDetail & { error?: string }>(`/orders/${order.body.id}/lines`, { token: w.seller.token, method: 'PUT', body: { lines } });
      const lessLine = [{ kind: 'custom', description: 'Algo', quantity: 1, unitPriceCents: 1_000 }];
      const less = await put(lessLine);
      expect(less.status).toBe(403); // el seller no baja el total con abonos
      const adminLess = await api<{ error?: string }>(`/orders/${order.body.id}/lines`, {
        token: w.admin.token,
        method: 'PUT',
        body: { lines: lessLine },
      });
      expect(adminLess.status).toBe(409); // ni el admin baja de lo abonado
      const more = await put([productLine(2)]);
      expect(more.status).toBe(200);
      expect(more.body).toMatchObject({ totalCents: 5_000, paidCents: 2_000, balanceCents: 3_000 });
      expect(more.body.items).toHaveLength(1);
    });
  });

  describe('abonos', () => {
    it('suman al abonado; sobrepago 400; idempotente; método inválido 400', async () => {
      const order = await create(w.seller.token, { lines: [productLine(1)] }); // 2500
      const uuid = crypto.randomUUID();
      const first = await pay(w.seller.token, order.body.id, 1_000, 'yape', { clientUuid: uuid });
      expect(first.status).toBe(201);
      expect(first.body).toMatchObject({ paidCents: 1_000, balanceCents: 1_500 });
      const retry = await pay(w.seller.token, order.body.id, 1_000, 'yape', { clientUuid: uuid });
      expect(retry.status).toBe(200);
      expect(retry.body.payments).toHaveLength(1);
      expect((await pay(w.seller.token, order.body.id, 1_501)).status).toBe(400);
      expect((await pay(w.seller.token, order.body.id, 100, 'bitcoin')).status).toBe(400);
      const full = await pay(w.seller.token, order.body.id, 1_500);
      expect(full.body.balanceCents).toBe(0);
      expect((await pay(w.seller.token, order.body.id, 100)).status).toBe(400);
    });

    it('efectivo exige caja abierta del puesto que cobra; el admin cobra en otro puesto', async () => {
      const world = await createWorld();
      const order = await create(world.seller.token);
      const noBox = await pay(world.seller.token, order.body.id, 1_000, 'efectivo');
      expect(noBox.status).toBe(409);
      expect(noBox.body.error).toMatch(/Abre la caja/);

      await openCash(world.sellerOther.token);
      const elsewhere = await pay(world.admin.token, order.body.id, 1_000, 'efectivo', { locationId: world.other.id });
      expect(elsewhere.status).toBe(201);
      expect(elsewhere.body.payments[0]).toMatchObject({ locationId: world.other.id });
      expect(elsewhere.body.payments[0]!.cashSessionId).not.toBeNull();
    });

    it('otro puesto 403; pedido cerrado 409', async () => {
      const order = await create(w.seller.token);
      expect((await pay(w.sellerOther.token, order.body.id, 100)).status).toBe(403);
      await setStatus(w.seller.token, order.body.id, 'cancelled', 'x');
      expect((await pay(w.seller.token, order.body.id, 100)).status).toBe(409);
    });

    it('anular: el saldo vuelve; motivo obligatorio; doble anulación 409; el seller ajeno 403', async () => {
      const order = await create(w.seller.token, { lines: [productLine(1)] });
      const paid = await pay(w.seller.token, order.body.id, 1_000);
      const paymentId = paid.body.payments[0]!.id;
      const void_ = (token: string, body: unknown) =>
        api<OrderDetail & { error?: string }>(`/order-payments/${paymentId}/void`, { token, method: 'POST', body });
      expect((await void_(w.seller.token, {})).status).toBe(400);
      expect((await void_(w.sellerOther.token, { reason: 'x' })).status).toBe(403);
      const ok = await void_(w.seller.token, { reason: 'devuelto al cliente' });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ paidCents: 0, balanceCents: 2_500 });
      expect(ok.body.payments[0]).toMatchObject({ voidReason: 'devuelto al cliente', voidedBy: w.seller.id });
      expect((await void_(w.seller.token, { reason: 'otra' })).status).toBe(409);
      expect((await api('/order-payments/999999/void', { token: w.admin.token, method: 'POST', body: { reason: 'x' } })).status).toBe(404);
    });

    it('un seller no anula un abono de una caja ya cerrada; el admin sí', async () => {
      const world = await createWorld();
      const sessionId = await openCash(world.seller.token);
      const order = await create(world.seller.token);
      const paid = await pay(world.seller.token, order.body.id, 1_000, 'efectivo');
      await api(`/cash-sessions/${sessionId}/close`, { token: world.seller.token, method: 'POST', body: {} });
      await openCash(world.seller.token);
      const id = paid.body.payments[0]!.id;
      const late = await api(`/order-payments/${id}/void`, { token: world.seller.token, method: 'POST', body: { reason: 'x' } });
      expect(late.status).toBe(403);
      const byAdmin = await api(`/order-payments/${id}/void`, { token: world.admin.token, method: 'POST', body: { reason: 'x' } });
      expect(byAdmin.status).toBe(200);
    });
  });

  describe('estados', () => {
    it('transiciones válidas; salto inválido 409; cancelar exige motivo (400)', async () => {
      const order = await create(w.seller.token);
      expect((await setStatus(w.seller.token, order.body.id, 'delivered')).status).toBe(409);
      expect((await setStatus(w.seller.token, order.body.id, 'cancelled')).status).toBe(400);
      expect((await setStatus(w.seller.token, order.body.id, 'in_production')).body.status).toBe('in_production');
      expect((await setStatus(w.seller.token, order.body.id, 'pending')).body.status).toBe('pending');
      const cancelled = await setStatus(w.seller.token, order.body.id, 'cancelled', 'sin tela');
      expect(cancelled.body).toMatchObject({ status: 'cancelled', cancelReason: 'sin tela', cancelledBy: w.seller.id });
      expect((await setStatus(w.seller.token, order.body.id, 'ready')).status).toBe(409);
    });

    it('entregar con saldo: el seller 409 "Cobra el saldo antes de entregar"; el admin puede', async () => {
      const order = await create(w.seller.token);
      await setStatus(w.seller.token, order.body.id, 'ready');
      const blocked = await setStatus(w.seller.token, order.body.id, 'delivered');
      expect(blocked.status).toBe(409);
      expect(blocked.body.error).toBe('Cobra el saldo antes de entregar');
      expect(await stockOf(polo.variantIds[0]!, w.loc.id)).toBe(0);

      const byAdmin = await setStatus(w.admin.token, order.body.id, 'delivered');
      expect(byAdmin.status).toBe(200);
      expect(byAdmin.body).toMatchObject({ status: 'delivered', deliveredBy: w.admin.id });
    });

    it('entregar descuenta stock del puesto del pedido (order_delivery) una sola vez', async () => {
      const world = await createWorld();
      const p = await createProduct([['S', 'Rojo']]);
      const order = await create(world.seller.token, { lines: [{ kind: 'product', variantId: p.variantIds[0], quantity: 4 }] });
      await pay(world.seller.token, order.body.id, order.body.totalCents, 'yape');
      await setStatus(world.seller.token, order.body.id, 'ready');
      const done = await setStatus(world.seller.token, order.body.id, 'delivered');
      expect(done.status).toBe(200);
      expect(await stockOf(p.variantIds[0]!, world.loc.id)).toBe(-4);
      expect(await movementsOf(p.variantIds[0]!, world.loc.id)).toEqual([{ type: 'order_delivery', qty_delta: -4 }]);
      expect((await setStatus(world.seller.token, order.body.id, 'delivered')).status).toBe(409);
      expect(await stockOf(p.variantIds[0]!, world.loc.id)).toBe(-4);
    });
  });
});
