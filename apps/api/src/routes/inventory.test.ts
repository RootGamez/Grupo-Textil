import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { InventoryMovementRow, PaginatedResult, StockRow } from '@fa/shared';
import { addStock, api, createStaff, locationId, seedProduct, type SeededProduct, type TestUser } from '../../test/fixtures';
import type { InventoryWriteResponse } from './inventory-writes';

describe('routes/inventory', () => {
  let admin: TestUser;
  let seller: TestUser;
  let pisco: number;
  let san: number;
  let product: SeededProduct;
  let variant: number;

  const post = (path: string, body: unknown, token = admin.token) =>
    api<InventoryWriteResponse>(`/inventory/${path}`, { token, method: 'POST', body });

  const level = async (variantId: number, location: number): Promise<number> => {
    const row = await env.DB.prepare('SELECT quantity FROM inventory_levels WHERE variant_id = ? AND location_id = ?')
      .bind(variantId, location).first<{ quantity: number }>();
    return row?.quantity ?? 0;
  };

  /** Invariante del dominio: inventory_levels.quantity = Σ qty_delta de sus movimientos. */
  const ledgerSum = async (variantId: number, location: number): Promise<number> => {
    const row = await env.DB.prepare('SELECT COALESCE(SUM(qty_delta), 0) AS s FROM inventory_movements WHERE variant_id = ? AND location_id = ?')
      .bind(variantId, location).first<{ s: number }>();
    return row!.s;
  };

  beforeAll(async () => {
    pisco = await locationId('pisco-comercial');
    san = await locationId('san-clemente');
    admin = await createStaff('admin');
    seller = await createStaff('seller', pisco);
    product = await seedProduct([['M', 'Blanco'], ['L', 'Blanco']]);
    variant = product.variantIds[0]!;
  });

  it('las escrituras son solo de admin/owner (403 al seller, 401 anónimo)', async () => {
    const body = { locationId: pisco, items: [{ variantId: variant, quantity: 1 }] };
    expect((await post('production', body, seller.token)).status).toBe(403);
    expect((await api('/inventory/production', { method: 'POST', body })).status).toBe(401);
    expect((await post('adjustments', { locationId: pisco, items: [], note: 'x' }, seller.token)).status).toBe(403);
  });

  it('producción suma al puesto vía movimiento (el trigger mantiene los niveles)', async () => {
    const res = await post('production', { locationId: pisco, items: [{ variantId: variant, quantity: 20 }], note: 'Lote 1' });
    expect(res).toMatchObject({ status: 201, body: { count: 1 } });
    expect(await level(variant, pisco)).toBe(20);
    expect(await ledgerSum(variant, pisco)).toBe(20);
  });

  it('valida variantes inexistentes/desactivadas, puesto inexistente, duplicados y cantidades', async () => {
    const item = (variantId: number, quantity = 1) => ({ variantId, quantity });
    expect((await post('production', { locationId: pisco, items: [item(99999)] })).status).toBe(400);
    expect((await post('production', { locationId: 99999, items: [item(variant)] })).status).toBe(400);
    expect((await post('production', { locationId: pisco, items: [item(variant), item(variant)] })).status).toBe(400);
    expect((await post('production', { locationId: pisco, items: [item(variant, 0)] })).status).toBe(400);
    const off = await seedProduct();
    await env.DB.prepare('UPDATE product_variants SET is_active = 0 WHERE id = ?').bind(off.variantIds[0]).run();
    expect((await post('production', { locationId: pisco, items: [item(off.variantIds[0]!)] })).status).toBe(400);
  });

  it('traslado: out + in con el mismo transfer_id, y permite dejar stock negativo en el origen', async () => {
    const res = await post('transfers', { fromLocationId: pisco, toLocationId: san, items: [{ variantId: variant, quantity: 25 }], note: 'Reposición' });
    expect(res.status).toBe(201);
    expect(res.body.count).toBe(2);
    expect(res.body.transferId).toBeTruthy();
    expect(await level(variant, pisco)).toBe(-5);
    expect(await level(variant, san)).toBe(25);
    const rows = await env.DB.prepare('SELECT type, qty_delta, location_id FROM inventory_movements WHERE transfer_id = ? ORDER BY id')
      .bind(res.body.transferId).all<{ type: string; qty_delta: number; location_id: number }>();
    expect(rows.results).toEqual([
      { type: 'transfer_out', qty_delta: -25, location_id: pisco },
      { type: 'transfer_in', qty_delta: 25, location_id: san },
    ]);
    expect((await post('transfers', { fromLocationId: san, toLocationId: san, items: [{ variantId: variant, quantity: 1 }] })).status).toBe(400);
  });

  it('ajuste: delta = contado − sistema, omite los de delta 0 y exige nota', async () => {
    const other = product.variantIds[1]!;
    await addStock(other, pisco, 4);
    const res = await post('adjustments', {
      locationId: pisco,
      items: [{ variantId: variant, countedQty: 10 }, { variantId: other, countedQty: 4 }],
      note: 'Conteo mensual',
    });
    expect(res.body.count).toBe(1); // solo `variant` (-5 → 10 = +15); `other` coincide
    expect(await level(variant, pisco)).toBe(10);
    expect(await level(other, pisco)).toBe(4);
    const empty = await post('adjustments', { locationId: pisco, items: [{ variantId: other, countedQty: 4 }], note: 'Sin cambios' });
    expect(empty.body.count).toBe(0);
    expect((await post('adjustments', { locationId: pisco, items: [{ variantId: other, countedQty: 1 }], note: '  ' })).status).toBe(400);
  });

  it('devolución: +qty en el puesto con nota obligatoria y venta existente opcional', async () => {
    const before = await level(variant, pisco);
    const res = await post('returns', { locationId: pisco, variantId: variant, quantity: 2, note: 'Talla equivocada' });
    expect(res.status).toBe(201);
    expect(await level(variant, pisco)).toBe(before + 2);
    expect((await post('returns', { locationId: pisco, variantId: variant, quantity: 2, note: 'x', saleId: 99999 })).status).toBe(400);
    expect((await post('returns', { locationId: pisco, variantId: variant, quantity: 2, note: '' })).status).toBe(400);
  });

  it('nunca desfasa niveles y movimientos (invariante)', async () => {
    for (const variantId of product.variantIds) {
      for (const location of [pisco, san]) expect(await level(variantId, location)).toBe(await ledgerSum(variantId, location));
    }
  });

  it('GET /stock: matriz por puesto para admin; el seller solo ve su puesto', async () => {
    const all = await api<StockRow[]>('/inventory/stock', { token: admin.token });
    const row = all.body.find((r) => r.variantId === variant)!;
    expect(row).toMatchObject({ productId: product.id, variantLabel: 'M / Blanco', size: 'M', color: 'Blanco', coverImageKey: null });
    expect(row.byLocation[pisco]).toBe(12);
    expect(row.byLocation[san]).toBe(25);
    expect(row.total).toBe(37);

    await env.DB.prepare("INSERT INTO product_media (product_id, type, r2_key, display_order) VALUES (?, 'image', ?, 0)")
      .bind(product.id, `products/${product.id}-cover.jpg`).run();
    const withCover = await api<StockRow[]>('/inventory/stock', { token: admin.token });
    expect(withCover.body.find((r) => r.variantId === variant)!.coverImageKey).toBe(`products/${product.id}-cover.jpg`);

    const own = await api<StockRow[]>('/inventory/stock', { token: seller.token });
    const ownRow = own.body.find((r) => r.variantId === variant)!;
    expect(Object.keys(ownRow.byLocation)).toEqual([String(pisco)]);
    expect((await api(`/inventory/stock?locationId=${san}`, { token: seller.token })).status).toBe(403);
    const filtered = await api<StockRow[]>(`/inventory/stock?locationId=${san}`, { token: admin.token });
    expect(Object.keys(filtered.body.find((r) => r.variantId === variant)!.byLocation)).toEqual([String(san)]);
  });

  it('GET /movements?productId: movimientos de todas las variantes del producto, combinable y validado', async () => {
    const other = await seedProduct([['S', 'Azul'], ['XL', 'Azul']]);
    const [s, xl] = other.variantIds as [number, number];
    await addStock(s, pisco, 3);
    await addStock(xl, pisco, 4);
    await addStock(xl, san, 5);

    const all = await api<PaginatedResult<InventoryMovementRow>>(`/inventory/movements?productId=${other.id}`, { token: admin.token });
    expect(all.body.total).toBe(3);
    expect(all.body.items.map((m) => m.variantLabel).sort()).toEqual(['S / Azul', 'XL / Azul', 'XL / Azul']);

    const combined = await api<PaginatedResult<InventoryMovementRow>>(
      `/inventory/movements?productId=${other.id}&variantId=${xl}&locationId=${pisco}&pageSize=1`,
      { token: admin.token },
    );
    expect(combined.body.total).toBe(1);
    expect(combined.body.items).toHaveLength(1);

    const own = await api<PaginatedResult<InventoryMovementRow>>(`/inventory/movements?productId=${other.id}`, { token: seller.token });
    expect(own.body.total).toBe(2);
    expect(own.body.items.every((m) => m.locationId === pisco)).toBe(true);

    expect((await api(`/inventory/movements?productId=abc`, { token: admin.token })).status).toBe(400);
    expect((await api(`/inventory/movements?productId=0`, { token: admin.token })).status).toBe(400);
  });

  it('GET /movements: más recientes primero, con nombres, filtrable y acotado al puesto del seller', async () => {
    const res = await api<PaginatedResult<InventoryMovementRow>>(`/inventory/movements?variantId=${variant}`, { token: admin.token });
    expect(res.body.items[0]).toMatchObject({ type: 'return', productName: expect.any(String), variantLabel: 'M / Blanco' });
    expect(res.body.items.map((m) => m.type)).toEqual(expect.arrayContaining(['production', 'transfer_out', 'transfer_in', 'adjustment', 'return']));

    const own = await api<PaginatedResult<InventoryMovementRow>>(`/inventory/movements?variantId=${variant}`, { token: seller.token });
    expect(own.body.items.every((m) => m.locationId === pisco)).toBe(true);
    expect((await api(`/inventory/movements?locationId=${san}`, { token: seller.token })).status).toBe(403);
  });

  it('el libro mayor es append-only (la DB rechaza UPDATE/DELETE)', async () => {
    await expect(env.DB.prepare('UPDATE inventory_movements SET note = ? WHERE id > 0').bind('x').run()).rejects.toThrow(/append-only/);
    await expect(env.DB.prepare('DELETE FROM inventory_movements WHERE id > 0').run()).rejects.toThrow(/append-only/);
  });
});
