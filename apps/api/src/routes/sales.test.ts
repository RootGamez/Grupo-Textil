import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { formatReceiptNumber, type PaginatedResult, type Sale, type SaleDetail } from '@fa/shared';
import {
  api,
  createProduct,
  createService,
  createWorld,
  movementsOf,
  openCash,
  stockOf,
  type TestProduct,
  type TestService,
  type World,
} from '../../test/ops/fixtures';

describe('routes/sales', () => {
  let w: World;
  let polo: TestProduct;
  let service: TestService;

  beforeAll(async () => {
    w = await createWorld();
    polo = await createProduct([['M', 'Blanco'], ['L', 'Blanco']]); // 1→25.00, 12→20.00
    service = await createService(); // 1→10.00, 50→8.00
    await openCash(w.seller.token);
  });

  const post = (token: string | undefined, body: Record<string, unknown>) =>
    api<SaleDetail & { error?: string }>('/sales', {
      token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), paymentMethod: 'efectivo', ...body },
    });
  const productLine = (index: number, quantity: number, unitPriceCents?: number) => ({
    kind: 'product',
    variantId: polo.variantIds[index],
    quantity,
    ...(unitPriceCents === undefined ? {} : { unitPriceCents }),
  });

  it('rechaza sin token (401) y sin caja abierta (409 "Abre la caja")', async () => {
    expect((await post(undefined, { lines: [productLine(0, 1)] })).status).toBe(401);
    const sinCaja = await post(w.sellerOther.token, { lines: [productLine(0, 1)] });
    expect(sinCaja.status).toBe(409);
    expect(sinCaja.body.error).toMatch(/Abre la caja/);
  });

  it('recalcula la lista con la escala por cantidad TOTAL del producto (6 M + 6 L = precio de 12)', async () => {
    const res = await post(w.seller.token, { lines: [productLine(0, 6), productLine(1, 6)] });
    expect(res.status).toBe(201);
    expect(res.body.items.map((i) => i.listUnitPriceCents)).toEqual([2_000, 2_000]);
    expect(res.body).toMatchObject({ listTotalCents: 24_000, totalCents: 24_000, discountCents: 0, locationId: w.loc.id });
  });

  it('regateo: guarda el precio real por línea y mide el descuento; el correlativo avanza por puesto', async () => {
    const first = await post(w.seller.token, { lines: [productLine(0, 2, 2_200)], cashReceivedCents: 5_000 });
    expect(first.body.items[0]).toMatchObject({ listUnitPriceCents: 2_500, unitPriceCents: 2_200, lineTotalCents: 4_400 });
    expect(first.body).toMatchObject({ listTotalCents: 5_000, totalCents: 4_400, discountCents: 600, changeCents: 600 });

    const second = await post(w.seller.token, { lines: [productLine(0, 1)] });
    const seq = (n: string) => Number(n.split('-')[1]);
    expect(seq(second.body.receiptNumber)).toBe(seq(first.body.receiptNumber) + 1);
    expect(first.body.receiptNumber).toBe(formatReceiptNumber(w.loc.series, seq(first.body.receiptNumber)));
    expect(first.body.location).toMatchObject({ id: w.loc.id, receiptSeries: w.loc.series });
    expect(first.body.sellerName).toBe('Test seller');
  });

  it('cobrar por encima de lista da descuento negativo', async () => {
    const res = await post(w.seller.token, { lines: [productLine(0, 1, 3_000)] });
    expect(res.body.discountCents).toBe(-500);
  });

  it('servicios: valida opciones, suma recargos y no exige stock; línea libre lista = real', async () => {
    const bad = await post(w.seller.token, { lines: [{ kind: 'service', serviceId: service.serviceId, optionIds: [], quantity: 1 }] });
    expect(bad.status).toBe(400);
    const ok = await post(w.seller.token, {
      lines: [
        { kind: 'service', serviceId: service.serviceId, optionIds: [service.optionIds.grande], quantity: 2 },
        { kind: 'custom', description: 'Arreglo de dobladillo', quantity: 1, unitPriceCents: 700 },
      ],
    });
    expect(ok.status).toBe(201);
    expect(ok.body.items[0]).toMatchObject({ lineKind: 'service', listUnitPriceCents: 1_150, lineTotalCents: 2_300 });
    expect(ok.body.items[0]!.options).toHaveLength(1);
    expect(ok.body.items[1]).toMatchObject({ lineKind: 'custom', listUnitPriceCents: 700, unitPriceCents: 700 });
    expect(ok.body.totalCents).toBe(3_000);
  });

  it('movimientos de stock: una venta descuenta, permite stock negativo, y anular lo devuelve', async () => {
    const world = await createWorld();
    const p = await createProduct();
    await openCash(world.seller.token);
    const sale = await api<SaleDetail>('/sales', {
      token: world.seller.token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), lines: [{ kind: 'product', variantId: p.variantIds[0], quantity: 3 }] },
    });
    expect(sale.status).toBe(201);
    expect(await stockOf(p.variantIds[0]!, world.loc.id)).toBe(-3);

    const voided = await api<SaleDetail>(`/sales/${sale.body.id}/void`, {
      token: world.seller.token,
      method: 'POST',
      body: { reason: 'cliente se arrepintió' },
    });
    expect(voided.status).toBe(200);
    expect(voided.body).toMatchObject({ voidReason: 'cliente se arrepintió', voidedBy: world.seller.id });
    expect(await stockOf(p.variantIds[0]!, world.loc.id)).toBe(0);
    expect((await movementsOf(p.variantIds[0]!, world.loc.id)).map((m) => m.type)).toEqual(['sale', 'sale_void']);

    const again = await api(`/sales/${sale.body.id}/void`, { token: world.seller.token, method: 'POST', body: { reason: 'otra vez' } });
    expect(again.status).toBe(409);
    expect(await stockOf(p.variantIds[0]!, world.loc.id)).toBe(0);
  });

  it('idempotencia: repetir el clientUuid devuelve 200 con la misma venta, sin duplicar stock', async () => {
    const clientUuid = crypto.randomUUID();
    const p = await createProduct();
    const body = { clientUuid, lines: [{ kind: 'product', variantId: p.variantIds[0], quantity: 1 }] };
    const first = await api<SaleDetail>('/sales', { token: w.seller.token, method: 'POST', body });
    const retry = await api<SaleDetail>('/sales', { token: w.seller.token, method: 'POST', body });
    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.id).toBe(first.body.id);
    expect(await stockOf(p.variantIds[0]!, w.loc.id)).toBe(-1);
    // otro puesto no puede leer la venta ajena por reintento
    const spy = await api('/sales', { token: w.sellerOther.token, method: 'POST', body });
    expect(spy.status).toBe(403);
  });

  it('efectivo recibido: solo en métodos de efectivo y debe cubrir el total (400)', async () => {
    const short = await post(w.seller.token, { lines: [productLine(0, 1)], cashReceivedCents: 100 });
    expect(short.status).toBe(400);
    const wrongMethod = await post(w.seller.token, { lines: [productLine(0, 1)], paymentMethod: 'yape', cashReceivedCents: 5_000 });
    expect(wrongMethod.status).toBe(400);
    const unknown = await post(w.seller.token, { lines: [productLine(0, 1)], paymentMethod: 'bitcoin' });
    expect(unknown.status).toBe(400);
  });

  it('variantes repetidas o inexistentes: 400', async () => {
    expect((await post(w.seller.token, { lines: [productLine(0, 1), productLine(0, 2)] })).status).toBe(400);
    expect((await post(w.seller.token, { lines: [{ kind: 'product', variantId: 999_999, quantity: 1 }] })).status).toBe(400);
  });

  it('ítem sin escalas: exige el precio real', async () => {
    const free = await createProduct([['', '']], []);
    const missing = await post(w.seller.token, { lines: [{ kind: 'product', variantId: free.variantIds[0], quantity: 1 }] });
    expect(missing.status).toBe(400);
    const priced = await post(w.seller.token, { lines: [{ kind: 'product', variantId: free.variantIds[0], quantity: 1, unitPriceCents: 900 }] });
    expect(priced.body).toMatchObject({ listTotalCents: 900, totalCents: 900 });
  });

  it('GET: el seller solo ve las de su puesto; el admin filtra por puesto y rango; detalle ajeno 403', async () => {
    const mine = await api<PaginatedResult<Sale>>('/sales', { token: w.seller.token });
    expect(mine.body.total).toBeGreaterThan(0);
    expect(mine.body.items.every((s) => s.locationId === w.loc.id)).toBe(true);
    expect((await api(`/sales?locationId=${w.other.id}`, { token: w.seller.token })).status).toBe(403);

    const admin = await api<PaginatedResult<Sale>>(`/sales?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(admin.body.total).toBe(mine.body.total);
    const future = await api<PaginatedResult<Sale>>(`/sales?locationId=${w.loc.id}&from=2999-01-01`, { token: w.admin.token });
    expect(future.body.total).toBe(0);

    const id = mine.body.items[0]!.id;
    expect((await api(`/sales/${id}`, { token: w.seller.token })).status).toBe(200);
    expect((await api(`/sales/${id}`, { token: w.sellerOther.token })).status).toBe(403);
    expect((await api('/sales/999999', { token: w.admin.token })).status).toBe(404);
  });

  it('anular: el seller solo ventas de su caja abierta; el admin también de cajas cerradas (snapshot intacto)', async () => {
    const world = await createWorld();
    const p = await createProduct();
    const sessionId = await openCash(world.seller.token);
    const sale = await api<SaleDetail>('/sales', {
      token: world.seller.token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), lines: [{ kind: 'product', variantId: p.variantIds[0], quantity: 1 }] },
    });
    // otro puesto no puede anular
    const foreign = await api(`/sales/${sale.body.id}/void`, { token: world.sellerOther.token, method: 'POST', body: { reason: 'x' } });
    expect(foreign.status).toBe(403);
    // motivo obligatorio
    expect((await api(`/sales/${sale.body.id}/void`, { token: world.seller.token, method: 'POST', body: {} })).status).toBe(400);

    await api(`/cash-sessions/${sessionId}/close`, { token: world.seller.token, method: 'POST', body: { reconcile: true, countedCashCents: 12_500 } });
    const late = await api(`/sales/${sale.body.id}/void`, { token: world.seller.token, method: 'POST', body: { reason: 'tarde' } });
    expect(late.status).toBe(403);
    const byAdmin = await api(`/sales/${sale.body.id}/void`, { token: world.admin.token, method: 'POST', body: { reason: 'corrección' } });
    expect(byAdmin.status).toBe(200);
    const row = await env.DB.prepare('SELECT close_snapshot_json AS s FROM cash_sessions WHERE id = ?').bind(sessionId).first<{ s: string }>();
    expect(JSON.parse(row!.s)).toMatchObject({ salesCount: 1, salesTotalCents: 2_500 });
  });

  it('el admin vende indicando locationId; sin él, 400', async () => {
    const world = await createWorld();
    const p = await createProduct();
    await openCash(world.seller.token);
    const line = [{ kind: 'product', variantId: p.variantIds[0], quantity: 1 }];
    expect((await post(world.admin.token, { lines: line })).status).toBe(400);
    const ok = await post(world.admin.token, { lines: line, locationId: world.loc.id });
    expect(ok.status).toBe(201);
    expect(ok.body.createdBy).toBe(world.admin.id);
  });
});
