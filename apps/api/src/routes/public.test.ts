import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CreateQuoteResponse, Fabric, ProductDetail, PublicCatalog, QuoteRecord, ServiceDetail, WhatsappConfig } from '@fa/shared';
import { api, createStaff, seedProduct, seedService, type SeededProduct, type SeededService, type TestUser } from '../../test/fixtures';

describe('rutas públicas', () => {
  let product: SeededProduct;
  let hiddenPrice: SeededProduct;
  let service: SeededService;
  let hiddenService: SeededService;
  let admin: TestUser;

  beforeAll(async () => {
    admin = await createStaff('admin');
    product = await seedProduct([['M', 'Blanco'], ['L', 'Blanco']]);
    hiddenPrice = await seedProduct([['', '']], [[1, 4000]], { showPriceOnWeb: false });
    service = await seedService();
    hiddenService = await seedService({ showPriceOnWeb: false });
  });

  describe('catálogo', () => {
    it('GET /public/catalog agrupa por categoría activa e incluye telas', async () => {
      const res = await api<PublicCatalog>('/public/catalog');
      expect(res.status).toBe(200);
      const items = res.body.products.flatMap((section) => section.items);
      const found = items.find((item) => item.id === product.id)!;
      expect(found).toMatchObject({ retailPriceCents: 2500, fromPriceCents: 2000 });
      expect(found.tiers).toEqual([{ minQty: 1, unitPriceCents: 2500 }, { minQty: 12, unitPriceCents: 2000 }]);
      expect(res.body.services.flatMap((s) => s.items).some((s) => s.id === service.id)).toBe(true);
      expect(res.body.fabrics).toHaveLength(12);
    });

    it('show_price_on_web = 0 ⇒ tiers [] y sin precio "desde" (producto y servicio)', async () => {
      const catalog = await api<PublicCatalog>('/public/catalog');
      const card = catalog.body.products.flatMap((s) => s.items).find((i) => i.id === hiddenPrice.id)!;
      expect(card).toMatchObject({ tiers: [], retailPriceCents: null, fromPriceCents: null });
      const detail = await api<ProductDetail>(`/public/products/${hiddenPrice.slug}`);
      expect(detail.body.tiers).toEqual([]);
      const svc = await api<ServiceDetail>(`/public/services/${hiddenService.slug}`);
      expect(svc.body.tiers).toEqual([]);
      // El CMS sí ve las escalas reales.
      const cms = await api<ProductDetail>(`/products/${hiddenPrice.id}`, { token: admin.token });
      expect(cms.body.tiers).toEqual([{ minQty: 1, unitPriceCents: 4000 }]);
    });

    it('la ficha pública solo muestra variantes y opciones activas; inactivos dan 404', async () => {
      await env.DB.prepare("UPDATE product_variants SET is_active = 0 WHERE id = ?").bind(product.variantIds[1]).run();
      const detail = await api<ProductDetail>(`/public/products/${product.slug}`);
      expect(detail.body.variants.map((v) => v.size)).toEqual(['M']);
      await env.DB.prepare("UPDATE service_options SET is_active = 0 WHERE label = '3D' AND group_id IN (SELECT id FROM service_option_groups WHERE service_id = ?)").bind(service.id).run();
      const svc = await api<ServiceDetail>(`/public/services/${service.slug}`);
      expect(svc.body.optionGroups[0]!.options.map((o) => o.label)).toEqual(['Plano']);

      const off = await seedProduct();
      await env.DB.prepare('UPDATE products SET is_active = 0 WHERE id = ?').bind(off.id).run();
      expect((await api(`/public/products/${off.slug}`)).status).toBe(404);
      expect((await api('/public/services/no-existe')).status).toBe(404);
    });

    it('fabrics y whatsapp públicos; solo telas activas', async () => {
      await env.DB.prepare("UPDATE fabrics SET is_active = 0 WHERE name = 'Denim'").run();
      const fabrics = await api<Fabric[]>('/public/fabrics');
      expect(fabrics.body.some((f) => f.name === 'Denim')).toBe(false);
      const wa = await api<WhatsappConfig>('/public/whatsapp');
      expect(wa.body.phoneNumber).toMatch(/^\d+$/);
    });
  });

  describe('POST /public/quotes', () => {
    const quote = (lines: unknown[], extra: Record<string, unknown> = {}) =>
      api<CreateQuoteResponse>('/public/quotes', { method: 'POST', body: { lines, ...extra } });

    it('recalcula con la escala por cantidad TOTAL del producto y arma el link de WhatsApp', async () => {
      // 6 + 6 polos del mismo producto → precio de la escala 12.
      const res = await quote(
        [
          { kind: 'product', productId: product.id, variantId: product.variantIds[0], quantity: 6 },
          { kind: 'product', productId: product.id, quantity: 6 },
        ],
        { customerName: 'Ana', phone: '999 888 777', note: 'Para el colegio' },
      );
      expect(res.status).toBe(201);
      expect(res.body.code).toMatch(/^[A-Z2-9]{6}$/);
      expect(res.body.quote.totalCents).toBe(12 * 2000);
      expect(res.body.quote.lines.map((l) => l.unitPriceCents)).toEqual([2000, 2000]);
      expect(res.body.message).toContain('Ana');
      expect(res.body.message).toContain(res.body.code);
      expect(res.body.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);

      const saved = await env.DB.prepare('SELECT * FROM quotes WHERE code = ?').bind(res.body.code).first<{ estimated_total_cents: number; status: string; has_unpriced_lines: number }>();
      expect(saved).toMatchObject({ estimated_total_cents: 24000, status: 'new', has_unpriced_lines: 0 });
    });

    it('servicio: escala + recargo de opciones por unidad; valida opciones obligatorias', async () => {
      const ok = await quote([{ kind: 'service', serviceId: service.id, optionIds: [service.options.basic], quantity: 12 }]);
      expect(ok.body.quote.lines[0]).toMatchObject({ baseUnitPriceCents: 800, surchargeCents: 0, unitPriceCents: 800 });
      expect((await quote([{ kind: 'service', serviceId: service.id, optionIds: [], quantity: 1 }])).status).toBe(400);
      expect((await quote([{ kind: 'service', serviceId: service.id, optionIds: [99999], quantity: 1 }])).status).toBe(400);
    });

    it('ítems con precio oculto quedan "a confirmar" y no suman al total', async () => {
      const res = await quote([
        { kind: 'product', productId: hiddenPrice.id, quantity: 3 },
        { kind: 'product', productId: product.id, quantity: 1 },
      ]);
      expect(res.body.quote.hasUnpricedLines).toBe(true);
      expect(res.body.quote.lines[0]!.unitPriceCents).toBeNull();
      expect(res.body.quote.totalCents).toBe(2500);
    });

    it('el cliente no puede forzar precios y los ids inválidos dan 400', async () => {
      const forged = await quote([{ kind: 'product', productId: product.id, quantity: 1, unitPriceCents: 1 }]);
      expect(forged.body.quote.totalCents).toBe(2500);
      expect((await quote([{ kind: 'product', productId: 99999, quantity: 1 }])).status).toBe(400);
      expect((await quote([{ kind: 'product', productId: product.id, variantId: hiddenPrice.variantIds[0], quantity: 1 }])).status).toBe(400);
      expect((await quote([])).status).toBe(400);
      expect((await quote([{ kind: 'product', productId: product.id, quantity: 0 }])).status).toBe(400);
    });
  });

  describe('GET/PATCH /quotes (admin)', () => {
    it('lista, filtra por estado y cambia el estado; el seller no entra', async () => {
      const created = await api<CreateQuoteResponse>('/public/quotes', {
        method: 'POST', body: { lines: [{ kind: 'product', productId: product.id, quantity: 1 }] },
      });
      expect((await api('/quotes')).status).toBe(401);
      expect((await api('/quotes', { token: (await createStaff('seller', 1)).token })).status).toBe(403);

      const list = await api<{ items: QuoteRecord[] }>('/quotes?status=new', { token: admin.token });
      const record = list.body.items.find((q) => q.code === created.body.code)!;
      expect(record.lines).toHaveLength(1);
      const patched = await api<QuoteRecord>(`/quotes/${record.id}`, { token: admin.token, method: 'PATCH', body: { status: 'won' } });
      expect(patched.body.status).toBe('won');
      const won = await api<{ items: QuoteRecord[] }>('/quotes?status=won', { token: admin.token });
      expect(won.body.items.some((q) => q.id === record.id)).toBe(true);
      expect((await api('/quotes?status=zzz', { token: admin.token })).status).toBe(400);
      expect((await api(`/quotes/${record.id}`, { token: admin.token, method: 'PATCH', body: { status: 'zzz' } })).status).toBe(400);
    });
  });

  describe('POST /public/events', () => {
    it('registra vista de producto o servicio y rechaza ids dobles/inexistentes', async () => {
      const view = await api('/public/events', { method: 'POST', body: { productId: product.id, type: 'view' } });
      const click = await api('/public/events', { method: 'POST', body: { serviceId: service.id, type: 'quote_click' } });
      expect([view.status, click.status]).toEqual([201, 201]);
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM events WHERE product_id = ? OR service_id = ?').bind(product.id, service.id).first<{ n: number }>();
      expect(count?.n).toBe(2);

      expect((await api('/public/events', { method: 'POST', body: { productId: 1, serviceId: 1, type: 'view' } })).status).toBe(400);
      expect((await api('/public/events', { method: 'POST', body: { type: 'view' } })).status).toBe(400);
      expect((await api('/public/events', { method: 'POST', body: { productId: 99999, type: 'view' } })).status).toBe(404);
      expect((await api('/public/events', { method: 'POST', body: { productId: product.id, type: 'otro' } })).status).toBe(400);
    });
  });
});
