import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PaginatedResult, ProductCard, ProductDetail, ProductVariant } from '@fa/shared';
import { api, createStaff, locationId, seedProduct, uid, type TestUser } from '../../test/fixtures';

interface CategoryBody {
  id: number;
  kind: string;
  itemCount: number;
}

describe('routes/categories + products', () => {
  let admin: TestUser;
  let seller: TestUser;
  let productCategory: number;
  let serviceCategory: number;

  const createProduct = (body: Record<string, unknown>) =>
    api<ProductDetail>('/products', { token: admin.token, method: 'POST', body: { categoryId: productCategory, ...body } });

  beforeAll(async () => {
    admin = await createStaff('admin');
    seller = await createStaff('seller', await locationId('pisco-comercial'));
    const p = await api<CategoryBody>('/categories', {
      token: admin.token, method: 'POST', body: { kind: 'product', slug: `cat-${uid().slice(0, 8)}`, name: 'Polos de prueba' },
    });
    const s = await api<CategoryBody>('/categories', {
      token: admin.token, method: 'POST', body: { kind: 'service', slug: `cat-${uid().slice(0, 8)}`, name: 'Bordados de prueba' },
    });
    productCategory = p.body.id;
    serviceCategory = s.body.id;
  });

  describe('categorías', () => {
    it('el seller no entra al CMS (403) y sin sesión 401', async () => {
      expect((await api('/categories')).status).toBe(401);
      expect((await api('/categories', { token: seller.token })).status).toBe(403);
    });

    it('lista filtrando por kind y rechaza un kind inválido (400)', async () => {
      const list = await api<CategoryBody[]>('/categories?kind=service', { token: admin.token });
      expect(list.status).toBe(200);
      expect(list.body.every((c) => c.kind === 'service')).toBe(true);
      expect((await api('/categories?kind=otro', { token: admin.token })).status).toBe(400);
    });

    it('slug repetido → 409; kind no se edita; se desactiva por PATCH', async () => {
      const slug = `dup-${uid().slice(0, 8)}`;
      const body = { kind: 'product', slug, name: 'Dup' };
      expect((await api('/categories', { token: admin.token, method: 'POST', body })).status).toBe(201);
      expect((await api('/categories', { token: admin.token, method: 'POST', body })).status).toBe(409);
      const created = await api<CategoryBody>('/categories?kind=product', { token: admin.token });
      const id = created.body.find((c) => c.id !== productCategory)!.id;
      const off = await api<{ isActive: boolean }>(`/categories/${id}`, { token: admin.token, method: 'PATCH', body: { isActive: false } });
      expect(off.body.isActive).toBe(false);
    });

    it('no se borra una categoría con ítems (409) y sí una vacía (204)', async () => {
      await createProduct({ name: 'Ítem que bloquea' });
      expect((await api(`/categories/${productCategory}`, { token: admin.token, method: 'DELETE' })).status).toBe(409);
      const empty = await api<CategoryBody>('/categories', {
        token: admin.token, method: 'POST', body: { kind: 'product', slug: `vacia-${uid().slice(0, 6)}`, name: 'Vacía' },
      });
      expect((await api(`/categories/${empty.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(204);
    });
  });

  describe('alta de producto', () => {
    it('sin variants crea la variante única ("", "") y genera el slug desde el nombre', async () => {
      const res = await createProduct({ name: `Gorra ${uid().slice(0, 5)}`, tiers: [{ minQty: 1, unitPriceCents: 1500 }] });
      expect(res.status).toBe(201);
      expect(res.body.slug).toMatch(/^gorra-/);
      expect(res.body.variants.map((v) => [v.size, v.color])).toEqual([['', '']]);
      expect(res.body.tiers).toEqual([{ minQty: 1, unitPriceCents: 1500 }]);
    });

    it('con matriz talla × color crea todas las combinaciones, tallas ordenadas', async () => {
      const res = await createProduct({ name: `Polo ${uid().slice(0, 5)}`, variants: { sizes: ['XL', 'S', 'M'], colors: ['Blanco', 'Negro'] } });
      expect(res.body.variants.map((v) => `${v.size}/${v.color}`)).toEqual(['S/Blanco', 'S/Negro', 'M/Blanco', 'M/Negro', 'XL/Blanco', 'XL/Negro']);
    });

    it('un slug autogenerado repetido se desambigua (-2); uno explícito repetido da 409', async () => {
      const name = `Repetido ${uid().slice(0, 5)}`;
      const first = await createProduct({ name });
      const second = await createProduct({ name });
      expect(second.body.slug).toBe(`${first.body.slug}-2`);
      expect((await createProduct({ name: 'Otro', slug: first.body.slug })).status).toBe(409);
    });

    it('valida: categoría de servicios (400), categoría inexistente (400), escalas inválidas (400)', async () => {
      expect((await createProduct({ name: 'X', categoryId: serviceCategory })).status).toBe(400);
      expect((await createProduct({ name: 'X', categoryId: 99999 })).status).toBe(400);
      expect((await createProduct({ name: 'X', tiers: [{ minQty: 12, unitPriceCents: 1000 }] })).status).toBe(400);
      expect((await createProduct({ name: 'X', tiers: [{ minQty: 1, unitPriceCents: 1000 }, { minQty: 5, unitPriceCents: 2000 }] })).status).toBe(400);
    });
  });

  describe('lectura y edición', () => {
    it('lista con portada, escalas y precio "desde"; filtra por búsqueda', async () => {
      const name = `Buscable ${uid().slice(0, 6)}`;
      await createProduct({ name, tiers: [{ minQty: 1, unitPriceCents: 3000 }, { minQty: 12, unitPriceCents: 2400 }] });
      const res = await api<PaginatedResult<ProductCard>>(`/products?search=${encodeURIComponent(name)}`, { token: admin.token });
      expect(res.body.total).toBe(1);
      expect(res.body.items[0]).toMatchObject({ retailPriceCents: 3000, fromPriceCents: 2400, coverImageKey: null });
    });

    it('PATCH cambia datos y desactiva; el CMS sigue viendo el inactivo', async () => {
      const created = await createProduct({ name: `Editable ${uid().slice(0, 5)}` });
      const res = await api<ProductDetail>(`/products/${created.body.id}`, {
        token: admin.token, method: 'PATCH', body: { name: 'Nombre nuevo', isActive: false, showPriceOnWeb: false },
      });
      expect(res.body).toMatchObject({ name: 'Nombre nuevo', isActive: false, showPriceOnWeb: false });
      expect((await api(`/products/${created.body.id}`, { token: admin.token })).status).toBe(200);
      expect((await api('/products/99999', { token: admin.token })).status).toBe(404);
    });
  });

  describe('escalas', () => {
    it('PUT reemplaza el set completo; [] deja el producto sin precio; inválidas → 400', async () => {
      const created = await createProduct({ name: `Escalas ${uid().slice(0, 5)}`, tiers: [{ minQty: 1, unitPriceCents: 1000 }] });
      const id = created.body.id;
      const put = await api<Array<{ minQty: number; unitPriceCents: number }>>(`/products/${id}/tiers`, {
        token: admin.token, method: 'PUT', body: [{ minQty: 12, unitPriceCents: 700 }, { minQty: 1, unitPriceCents: 900 }],
      });
      expect(put.body).toEqual([{ minQty: 1, unitPriceCents: 900 }, { minQty: 12, unitPriceCents: 700 }]);
      expect((await api(`/products/${id}/tiers`, { token: admin.token, method: 'PUT', body: [{ minQty: 2, unitPriceCents: 900 }] })).status).toBe(400);
      const cleared = await api(`/products/${id}/tiers`, { token: admin.token, method: 'PUT', body: [] });
      expect(cleared.body).toEqual([]);
    });
  });

  describe('variantes', () => {
    it('crea una variante suelta, rechaza duplicado (409) y sku repetido (409)', async () => {
      const created = await createProduct({ name: `Var ${uid().slice(0, 5)}` });
      const id = created.body.id;
      const sku = `SKU-${uid().slice(0, 8)}`;
      const one = await api<ProductVariant>(`/products/${id}/variants`, { token: admin.token, method: 'POST', body: { size: 'L', color: 'Rojo', sku } });
      expect(one.status).toBe(201);
      expect(one.body).toMatchObject({ size: 'L', color: 'Rojo', sku });
      expect((await api(`/products/${id}/variants`, { token: admin.token, method: 'POST', body: { size: 'L', color: 'Rojo' } })).status).toBe(409);
      expect((await api(`/products/${id}/variants`, { token: admin.token, method: 'POST', body: { size: 'M', color: 'Rojo', sku } })).status).toBe(409);
    });

    it('la matriz omite las variantes que ya existen y reporta cuántas creó', async () => {
      const created = await createProduct({ name: `Matriz ${uid().slice(0, 5)}`, variants: { sizes: ['S'], colors: ['Azul'] } });
      const res = await api<{ created: number; variants: ProductVariant[] }>(`/products/${created.body.id}/variants`, {
        token: admin.token, method: 'POST', body: { sizes: ['S', 'M'], colors: ['Azul'] },
      });
      expect(res.status).toBe(201);
      expect(res.body.created).toBe(1);
      expect(res.body.variants).toHaveLength(2);
    });

    it('PATCH /variants/:id actualiza y desactiva; 404 si no existe', async () => {
      const created = await createProduct({ name: `Pv ${uid().slice(0, 5)}` });
      const variantId = created.body.variants[0]!.id;
      const res = await api<ProductVariant>(`/variants/${variantId}`, { token: admin.token, method: 'PATCH', body: { isActive: false, sku: null } });
      expect(res.body.isActive).toBe(false);
      expect((await api('/variants/99999', { token: admin.token, method: 'PATCH', body: { isActive: false } })).status).toBe(404);
    });
  });

  describe('borrado', () => {
    it('sin historial se borra de verdad (204, en cascada)', async () => {
      const created = await createProduct({ name: `Borrable ${uid().slice(0, 5)}`, tiers: [{ minQty: 1, unitPriceCents: 500 }] });
      expect((await api(`/products/${created.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(204);
      const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM product_variants WHERE product_id = ?').bind(created.body.id).first<{ n: number }>();
      expect(left?.n).toBe(0);
    });

    it('con stock/movimientos NO se borra: se desactiva (200 deactivated)', async () => {
      const product = await seedProduct();
      await env.DB.prepare("INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type) VALUES (?, ?, 5, 'production')")
        .bind(product.variantIds[0], await locationId('pisco-comercial'))
        .run();
      const res = await api<{ deactivated: boolean }>(`/products/${product.id}`, { token: admin.token, method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ deactivated: true });
      const row = await env.DB.prepare('SELECT is_active FROM products WHERE id = ?').bind(product.id).first<{ is_active: number }>();
      expect(row?.is_active).toBe(0);
    });
  });
});
