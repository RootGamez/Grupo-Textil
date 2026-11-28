import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addStock,
  api,
  createStaff,
  locationId,
  seedProduct,
  seedService,
  type SeededProduct,
  type SeededService,
  type TestUser,
} from '../../test/fixtures';
import type { PosCatalog } from './pos';

describe('GET /pos/catalog', () => {
  let admin: TestUser;
  let seller: TestUser;
  let pisco: number;
  let san: number;
  let product: SeededProduct;
  let service: SeededService;

  beforeAll(async () => {
    pisco = await locationId('pisco-comercial');
    san = await locationId('san-clemente');
    admin = await createStaff('admin');
    seller = await createStaff('seller', pisco);
    product = await seedProduct([['L', 'Negro'], ['M', 'Negro']], [[1, 2500], [12, 2000]], { showPriceOnWeb: false });
    service = await seedService();
    await addStock(product.variantIds[1]!, pisco, 10);
    await addStock(product.variantIds[1]!, pisco, -3);
    await addStock(product.variantIds[0]!, san, 7);
  });

  it('exige sesión (401) y el admin debe indicar un puesto válido (400)', async () => {
    expect((await api('/pos/catalog')).status).toBe(401);
    expect((await api('/pos/catalog', { token: admin.token })).status).toBe(400);
    expect((await api('/pos/catalog?locationId=99999', { token: admin.token })).status).toBe(400);
  });

  it('el vendedor recibe SU puesto con escalas completas (aunque el precio esté oculto en la web) y su stock', async () => {
    const res = await api<PosCatalog>('/pos/catalog', { token: seller.token });
    expect(res.status).toBe(200);
    expect(res.body.location).toMatchObject({ id: pisco, slug: 'pisco-comercial', kind: 'retail' });
    const found = res.body.products.find((p) => p.id === product.id)!;
    expect(found.tiers).toEqual([{ minQty: 1, unitPriceCents: 2500 }, { minQty: 12, unitPriceCents: 2000 }]);
    expect(found.variants.map((v) => [v.size, v.quantity])).toEqual([['M', 7], ['L', 0]]);
    expect(found.variants[0]!.productName).toBe(found.name);
    const svc = res.body.services.find((s) => s.id === service.id)!;
    expect(svc.tiers).toHaveLength(2);
    expect(svc.optionGroups[0]!.options.map((o) => [o.label, o.surchargeCents])).toEqual([['Plano', 0], ['3D', 300]]);
  });

  it('un vendedor no puede pedir el catálogo de otro puesto (403); el admin sí y ve el stock de ese puesto', async () => {
    expect((await api(`/pos/catalog?locationId=${san}`, { token: seller.token })).status).toBe(403);
    const res = await api<PosCatalog>(`/pos/catalog?locationId=${san}`, { token: admin.token });
    const found = res.body.products.find((p) => p.id === product.id)!;
    expect(found.variants.map((v) => [v.size, v.quantity])).toEqual([['M', 0], ['L', 7]]);
  });

  it('omite productos y variantes inactivos', async () => {
    const other = await seedProduct([['S', 'Rojo'], ['XL', 'Rojo']]);
    await env.DB.prepare('UPDATE product_variants SET is_active = 0 WHERE id = ?').bind(other.variantIds[1]).run();
    const res = await api<PosCatalog>('/pos/catalog', { token: seller.token });
    expect(res.body.products.find((p) => p.id === other.id)!.variants.map((v) => v.size)).toEqual(['S']);
    await env.DB.prepare('UPDATE products SET is_active = 0 WHERE id = ?').bind(other.id).run();
    const after = await api<PosCatalog>('/pos/catalog', { token: seller.token });
    expect(after.body.products.some((p) => p.id === other.id)).toBe(false);
  });
});
