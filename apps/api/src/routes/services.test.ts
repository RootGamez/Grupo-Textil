import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Fabric, ServiceDetail, ServiceOption, ServiceOptionGroup, WhatsappConfig } from '@fa/shared';
import { api, createStaff, seedService, uid, type TestUser } from '../../test/fixtures';

describe('routes/services (+ opciones, telas, WhatsApp)', () => {
  let admin: TestUser;
  let serviceCategory: number;

  const createService = (body: Record<string, unknown> = {}) =>
    api<ServiceDetail>('/services', {
      token: admin.token, method: 'POST', body: { categoryId: serviceCategory, name: `Estampado ${uid().slice(0, 6)}`, ...body },
    });

  beforeAll(async () => {
    admin = await createStaff('admin');
    const category = await api<{ id: number }>('/categories', {
      token: admin.token, method: 'POST', body: { kind: 'service', slug: `serv-${uid().slice(0, 8)}`, name: 'Servicios' },
    });
    serviceCategory = category.body.id;
  });

  it('crea con escalas y devuelve la ficha con grupos vacíos; un producto-categoría da 400', async () => {
    const res = await createService({ tiers: [{ minQty: 1, unitPriceCents: 900 }] });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tiers: [{ minQty: 1, unitPriceCents: 900 }], optionGroups: [], isActive: true });
    const productCategory = await api<{ id: number }>('/categories', {
      token: admin.token, method: 'POST', body: { kind: 'product', slug: `prod-${uid().slice(0, 8)}`, name: 'Ropa' },
    });
    expect((await createService({ categoryId: productCategory.body.id })).status).toBe(400);
  });

  it('PUT tiers y PATCH funcionan igual que en productos', async () => {
    const created = await createService();
    const id = created.body.id;
    const tiers = await api(`/services/${id}/tiers`, {
      token: admin.token, method: 'PUT', body: [{ minQty: 1, unitPriceCents: 800 }, { minQty: 50, unitPriceCents: 500 }],
    });
    expect(tiers.body).toEqual([{ minQty: 1, unitPriceCents: 800 }, { minQty: 50, unitPriceCents: 500 }]);
    const patched = await api<ServiceDetail>(`/services/${id}`, { token: admin.token, method: 'PATCH', body: { showPriceOnWeb: false } });
    expect(patched.body.showPriceOnWeb).toBe(false);
  });

  it('grupos y opciones: alta, edición, nombre repetido (409) y borrado', async () => {
    const service = await createService();
    const base = `/services/${service.body.id}/option-groups`;
    const group = await api<ServiceOptionGroup>(base, {
      token: admin.token, method: 'POST', body: { name: 'Ubicación', selection: 'multiple', isRequired: true },
    });
    expect(group.status).toBe(201);
    expect((await api(base, { token: admin.token, method: 'POST', body: { name: 'Ubicación' } })).status).toBe(409);

    const option = await api<ServiceOption>(`/option-groups/${group.body.id}/options`, {
      token: admin.token, method: 'POST', body: { label: 'Pecho', surchargeCents: 150 },
    });
    expect(option.body).toMatchObject({ label: 'Pecho', surchargeCents: 150, isActive: true });
    expect((await api(`/option-groups/${group.body.id}/options`, { token: admin.token, method: 'POST', body: { label: 'Pecho' } })).status).toBe(409);
    expect((await api(`/option-groups/${group.body.id}/options`, { token: admin.token, method: 'POST', body: { label: 'X', surchargeCents: -1 } })).status).toBe(400);

    const edited = await api<ServiceOption>(`/service-options/${option.body.id}`, { token: admin.token, method: 'PATCH', body: { surchargeCents: 0, isActive: false } });
    expect(edited.body).toMatchObject({ surchargeCents: 0, isActive: false });

    const detail = await api<ServiceDetail>(`/services/${service.body.id}`, { token: admin.token });
    expect(detail.body.optionGroups[0]).toMatchObject({ name: 'Ubicación', isRequired: true });
    expect(detail.body.optionGroups[0]!.options).toHaveLength(1);

    expect((await api(`/service-options/${option.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(204);
    expect((await api(`/option-groups/${group.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(204);
    expect((await api(`/option-groups/${group.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(404);
  });

  it('un servicio vendido no se borra: se desactiva', async () => {
    const service = await seedService();
    const session = await env.DB.prepare("INSERT INTO cash_sessions (location_id, closed_at) VALUES (1, datetime('now')) RETURNING id").first<{ id: number }>();
    const sale = await env.DB.prepare(
      `INSERT INTO sales (location_id, session_id, receipt_series, receipt_seq, receipt_number, list_total_cents, total_cents, payment_method, client_uuid)
       VALUES (1, ?, 'NV01', 9000, 'NV01-00009000', 0, 0, 'efectivo', ?) RETURNING id`,
    ).bind(session!.id, crypto.randomUUID()).first<{ id: number }>();
    await env.DB.prepare(
      `INSERT INTO sale_items (sale_id, line_kind, service_id, description, quantity, list_unit_price_cents, unit_price_cents, line_total_cents)
       VALUES (?, 'service', ?, 'Bordado', 1, 0, 0, 0)`,
    ).bind(sale!.id, service.id).run();
    const res = await api<{ deactivated: boolean }>(`/services/${service.id}`, { token: admin.token, method: 'DELETE' });
    expect(res.body).toEqual({ deactivated: true });
  });

  it('telas: CRUD completo (el borrado es real)', async () => {
    const created = await api<Fabric>('/fabrics', { token: admin.token, method: 'POST', body: { name: `Tela ${uid().slice(0, 6)}`, weightLabel: 'Medio' } });
    expect(created.status).toBe(201);
    expect((await api('/fabrics', { token: admin.token, method: 'POST', body: { name: created.body.name } })).status).toBe(409);
    const edited = await api<Fabric>(`/fabrics/${created.body.id}`, { token: admin.token, method: 'PATCH', body: { isActive: false } });
    expect(edited.body.isActive).toBe(false);
    const list = await api<Fabric[]>('/fabrics', { token: admin.token });
    expect(list.body.length).toBeGreaterThanOrEqual(13); // 12 de 0003 + la nueva
    expect((await api(`/fabrics/${created.body.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(204);
  });

  it('WhatsApp: lee la fila única y valida el número al editar', async () => {
    const config = await api<WhatsappConfig>('/whatsapp', { token: admin.token });
    expect(config.body.phoneNumber).toMatch(/^\d{8,15}$/);
    expect((await api('/whatsapp', { token: admin.token, method: 'PATCH', body: { phoneNumber: '+51 9' } })).status).toBe(400);
    const patched = await api<WhatsappConfig>('/whatsapp', { token: admin.token, method: 'PATCH', body: { phoneNumber: '51911222333' } });
    expect(patched.body.phoneNumber).toBe('51911222333');
    expect(patched.body.messageTemplate).toBe(config.body.messageTemplate);
  });
});
