import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_CENTS, type OrderDetail, type SaleDetail } from '@fa/shared';
import {
  api,
  createProduct,
  createService,
  createWorld,
  openCash,
  type TestProduct,
  type TestService,
  type World,
} from '../../test/ops/fixtures';

type Err = { error?: string };

/** Tope de regateo (puntos básicos) directo en D1: el endpoint PATCH /settings se prueba en settings.test.ts. */
const setCap = (bp: number) =>
  env.DB.prepare('UPDATE business_settings SET max_seller_discount_bp = ? WHERE id = 1').bind(bp).run();

describe('tope de regateo, pedidos con abonos y tope de total', () => {
  let w: World;
  let polo: TestProduct; // 1→25.00, 12→20.00
  let service: TestService; // 1→10.00 (+1.50 opción "grande")
  let free: TestProduct; // sin escalas: sin precio de lista

  beforeAll(async () => {
    await setCap(2000);
    w = await createWorld();
    polo = await createProduct([['M', 'Blanco']]);
    free = await createProduct([['U', 'Unico']], []);
    service = await createService();
    await openCash(w.seller.token);
  });

  afterAll(async () => {
    await setCap(2000);
  });

  const product = (quantity: number, unitPriceCents?: number, source: TestProduct = polo) => ({
    kind: 'product',
    variantId: source.variantIds[0],
    quantity,
    ...(unitPriceCents === undefined ? {} : { unitPriceCents }),
  });
  const sell = (token: string, lines: unknown[]) =>
    api<SaleDetail & Err>('/sales', {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), paymentMethod: 'yape', locationId: w.loc.id, lines },
    });
  const createOrder = (token: string, lines: unknown[]) =>
    api<OrderDetail & Err>('/orders', {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), customerName: 'Colegio Test', locationId: w.loc.id, lines },
    });
  const putLines = (token: string, orderId: number, lines: unknown[]) =>
    api<OrderDetail & Err>(`/orders/${orderId}/lines`, { token, method: 'PUT', body: { lines } });
  const pay = (token: string, orderId: number, amountCents: number) =>
    api<OrderDetail & Err>(`/orders/${orderId}/payments`, {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), amountCents, paymentMethod: 'yape' },
    });

  describe('venta', () => {
    it('seller por debajo del mínimo: 422 con el mínimo y el % en el mensaje', async () => {
      const res = await sell(w.seller.token, [product(1, 1_999)]); // lista 2500, mínimo 2000
      expect(res.status).toBe(422);
      expect(res.body.error).toMatch(/precio mínimo para Polo/);
      expect(res.body.error).toMatch(/S\/\s20\.00/);
      expect(res.body.error).toContain('tope de regateo 20%');
    });

    it('seller exactamente en el mínimo: 201 (cota inclusiva)', async () => {
      const res = await sell(w.seller.token, [product(1, 2_000)]);
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ totalCents: 2_000, discountCents: 500 });
    });

    it('el mínimo se calcula sobre la lista de la escala por cantidad total (12 → 20.00, mínimo 16.00)', async () => {
      expect((await sell(w.seller.token, [product(12, 1_599)])).status).toBe(422);
      expect((await sell(w.seller.token, [product(12, 1_600)])).status).toBe(201);
    });

    it('servicio: el mínimo parte de la lista con recargo (11.50 → 9.20)', async () => {
      const line = (price: number) => ({
        kind: 'service',
        serviceId: service.serviceId,
        optionIds: [service.optionIds.grande],
        quantity: 1,
        unitPriceCents: price,
      });
      const low = await sell(w.seller.token, [line(919)]);
      expect(low.status).toBe(422);
      expect(low.body.error).toMatch(/S\/\s9\.20/);
      expect((await sell(w.seller.token, [line(920)])).status).toBe(201);
    });

    it('cobrar por encima de lista no tiene problema', async () => {
      expect((await sell(w.seller.token, [product(1, 4_000)])).status).toBe(201);
    });

    it('admin y owner no tienen tope', async () => {
      const byAdmin = await sell(w.admin.token, [product(1, 100)]); // sin locationId el admin vende en la caja del puesto indicado
      expect(byAdmin.status).toBe(201);
      expect(byAdmin.body.totalCents).toBe(100);
      expect((await sell(w.owner.token, [product(1, 1)])).status).toBe(201);
    });

    it('líneas libres e ítems sin precio de lista no tienen tope para el seller', async () => {
      const res = await sell(w.seller.token, [
        { kind: 'custom', description: 'Arreglo', quantity: 1, unitPriceCents: 50 },
        product(1, 10, free),
      ]);
      expect(res.status).toBe(201);
      expect(res.body.totalCents).toBe(60);
    });

    it('un tope cambiado en los ajustes aplica de inmediato (0 % = solo lista; 100 % = libre)', async () => {
      await setCap(0);
      expect((await sell(w.seller.token, [product(1, 2_499)])).status).toBe(422);
      expect((await sell(w.seller.token, [product(1, 2_500)])).status).toBe(201);
      await setCap(10_000);
      expect((await sell(w.seller.token, [product(1, 1)])).status).toBe(201);
      await setCap(2000);
    });

    it('la línea que rompe el tope impide toda la venta (no se guarda nada)', async () => {
      const uuid = crypto.randomUUID();
      const res = await api<Err>('/sales', {
        token: w.seller.token,
        method: 'POST',
        body: { clientUuid: uuid, paymentMethod: 'yape', lines: [product(1, 2_500), { kind: 'service', serviceId: service.serviceId, optionIds: [service.optionIds.tecnica], quantity: 1, unitPriceCents: 100 }] },
      });
      expect(res.status).toBe(422);
      const saved = await env.DB.prepare('SELECT id FROM sales WHERE client_uuid = ?').bind(uuid).first();
      expect(saved).toBeNull();
    });
  });

  describe('pedido: creación y reemplazo de líneas', () => {
    it('POST /orders: seller 422 bajo el mínimo, 201 en el mínimo; admin sin tope', async () => {
      const low = await createOrder(w.seller.token, [product(1, 1_999)]);
      expect(low.status).toBe(422);
      expect(low.body.error).toContain('tope de regateo 20%');
      expect((await createOrder(w.seller.token, [product(1, 2_000)])).status).toBe(201);
      expect((await createOrder(w.admin.token, [product(1, 500)])).status).toBe(201);
    });

    it('PUT /orders/:id/lines: seller 422 bajo el mínimo, 200 en el mínimo; admin sin tope', async () => {
      const order = await createOrder(w.seller.token, [product(1)]);
      const low = await putLines(w.seller.token, order.body.id, [product(1, 1_000)]);
      expect(low.status).toBe(422);
      expect(low.body.error).toMatch(/precio mínimo/);
      expect((await putLines(w.seller.token, order.body.id, [product(1, 2_000)])).status).toBe(200);
      const byAdmin = await putLines(w.admin.token, order.body.id, [product(1, 300)]);
      expect(byAdmin.status).toBe(200);
      expect(byAdmin.body.totalCents).toBe(300);
    });
  });

  describe('pedido con abonos: el seller no baja el total', () => {
    it('seller 403 al bajar con abonos; el pedido queda intacto', async () => {
      const order = await createOrder(w.seller.token, [product(2)]); // 5000
      await pay(w.seller.token, order.body.id, 1_000);
      const res = await putLines(w.seller.token, order.body.id, [product(1)]); // 2500 < 5000
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Solo un administrador puede bajar el total de un pedido con abonos');
      const after = await api<OrderDetail>(`/orders/${order.body.id}`, { token: w.seller.token });
      expect(after.body).toMatchObject({ totalCents: 5_000, paidCents: 1_000 });
    });

    it('seller puede mantener o subir el total con abonos', async () => {
      const order = await createOrder(w.seller.token, [product(2)]);
      await pay(w.seller.token, order.body.id, 1_000);
      expect((await putLines(w.seller.token, order.body.id, [product(2)])).status).toBe(200);
      const up = await putLines(w.seller.token, order.body.id, [product(3)]);
      expect(up.status).toBe(200);
      expect(up.body.totalCents).toBe(7_500);
    });

    it('seller sí puede bajar si no hay abonos vigentes (sin abonos o con abono anulado)', async () => {
      const plain = await createOrder(w.seller.token, [product(2)]);
      expect((await putLines(w.seller.token, plain.body.id, [product(1)])).status).toBe(200);

      const order = await createOrder(w.seller.token, [product(2)]);
      const paid = await pay(w.seller.token, order.body.id, 1_000);
      const voided = await api(`/order-payments/${paid.body.payments[0]!.id}/void`, {
        token: w.seller.token,
        method: 'POST',
        body: { reason: 'error de monto' },
      });
      expect(voided.status).toBe(200);
      expect((await putLines(w.seller.token, order.body.id, [product(1)])).status).toBe(200);
    });

    it('admin sí puede bajar con abonos mientras el total siga >= lo abonado', async () => {
      const order = await createOrder(w.seller.token, [product(2)]); // 5000
      await pay(w.seller.token, order.body.id, 2_000);
      const ok = await putLines(w.admin.token, order.body.id, [product(1)]); // 2500 >= 2000
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ totalCents: 2_500, paidCents: 2_000 });
      const tooLow = await putLines(w.admin.token, order.body.id, [
        { kind: 'custom', description: 'x', quantity: 1, unitPriceCents: 1_999 },
      ]);
      expect(tooLow.status).toBe(409);
    });
  });

  describe('tope de total (MAX_CENTS)', () => {
    const huge = (unitPriceCents: number, quantity: number) => ({
      kind: 'custom',
      description: 'Lote',
      quantity,
      unitPriceCents,
    });

    it('venta: total sobre MAX_CENTS = 422 (seller y admin)', async () => {
      const lines = [huge(MAX_CENTS, 2)];
      for (const token of [w.seller.token, w.admin.token]) {
        const res = await sell(token, lines);
        expect(res.status).toBe(422);
        expect(res.body.error).toMatch(/total no puede superar/);
      }
    });

    it('venta: justo MAX_CENTS se acepta', async () => {
      expect((await sell(w.admin.token, [huge(MAX_CENTS, 1)])).status).toBe(201);
    });

    it('pedido (crear y reemplazar líneas): 422', async () => {
      expect((await createOrder(w.seller.token, [huge(MAX_CENTS, 2)])).status).toBe(422);
      const order = await createOrder(w.seller.token, [product(1)]);
      expect((await putLines(w.admin.token, order.body.id, [huge(60_000_000, 2)])).status).toBe(422);
    });
  });
});
