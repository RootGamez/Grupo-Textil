import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Location } from '@fa/shared';
import { api, createStaff, locationId, uid, type TestUser } from '../../test/fixtures';

const newLocation = (overrides: Record<string, unknown> = {}) => ({
  slug: `puesto-${uid().slice(0, 8)}`,
  name: 'Puesto de prueba',
  kind: 'retail',
  receiptSeries: `T${uid().slice(0, 3).toUpperCase()}`,
  ...overrides,
});

describe('routes/locations', () => {
  let admin: TestUser;
  let seller: TestUser;
  let pisco: number;

  beforeAll(async () => {
    pisco = await locationId('pisco-comercial');
    admin = await createStaff('admin');
    seller = await createStaff('seller', pisco);
  });

  it('exige sesión (401)', async () => {
    expect((await api('/locations')).status).toBe(401);
  });

  it('el admin ve los 3 puestos de referencia; el seller solo el suyo', async () => {
    const all = await api<Location[]>('/locations', { token: admin.token });
    expect(all.body.map((l) => l.slug)).toEqual(expect.arrayContaining(['pisco-comercial', 'pisco-servicios', 'san-clemente']));
    const own = await api<Location[]>('/locations', { token: seller.token });
    expect(own.body.map((l) => l.id)).toEqual([pisco]);
  });

  it('solo admin/owner crean puestos (403 al seller)', async () => {
    expect((await api('/locations', { token: seller.token, method: 'POST', body: newLocation() })).status).toBe(403);
    const created = await api<Location>('/locations', { token: admin.token, method: 'POST', body: newLocation({ name: 'Nuevo' }) });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ kind: 'retail', receiptNextNumber: 1, isActive: true });
  });

  it('rechaza serie repetida (409) y serie inválida (400)', async () => {
    expect((await api('/locations', { token: admin.token, method: 'POST', body: newLocation({ receiptSeries: 'NV01' }) })).status).toBe(409);
    expect((await api('/locations', { token: admin.token, method: 'POST', body: newLocation({ receiptSeries: 'nv9' }) })).status).toBe(400);
  });

  it('PATCH: edita datos y respeta el correlativo ya emitido', async () => {
    const created = await api<Location>('/locations', { token: admin.token, method: 'POST', body: newLocation() });
    const id = created.body.id;
    const edited = await api<Location>(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { address: 'Av. Perú 123' } });
    expect(edited.body.address).toBe('Av. Perú 123');

    // Continuar el talonario de papel: permitido sin ventas emitidas.
    expect((await api(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { receiptNextNumber: 500 } })).status).toBe(200);

    // Con una venta emitida (seq 7) el próximo correlativo debe ser > 7 y la serie queda congelada.
    const session = await env.DB.prepare(
      "INSERT INTO cash_sessions (location_id, closed_at) VALUES (?, datetime('now')) RETURNING id",
    ).bind(id).first<{ id: number }>();
    await env.DB.prepare(
      `INSERT INTO sales (location_id, session_id, receipt_series, receipt_seq, receipt_number, list_total_cents,
                          total_cents, payment_method, client_uuid)
       VALUES (?, ?, ?, 600, ?, 0, 0, 'efectivo', ?)`,
    )
      .bind(id, session!.id, created.body.receiptSeries, `${created.body.receiptSeries}-00000600`, crypto.randomUUID())
      .run();
    expect((await api(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { receiptNextNumber: 600 } })).status).toBe(409);
    expect((await api(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { receiptSeries: 'ZZZ9' } })).status).toBe(409);
  });

  it('no desactiva un puesto con caja abierta (409); sin caja sí', async () => {
    const created = await api<Location>('/locations', { token: admin.token, method: 'POST', body: newLocation() });
    const id = created.body.id;
    await env.DB.prepare('INSERT INTO cash_sessions (location_id) VALUES (?)').bind(id).run();
    expect((await api(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { isActive: false } })).status).toBe(409);
    await env.DB.prepare("UPDATE cash_sessions SET closed_at = datetime('now') WHERE location_id = ?").bind(id).run();
    const off = await api<Location>(`/locations/${id}`, { token: admin.token, method: 'PATCH', body: { isActive: false } });
    expect(off.body.isActive).toBe(false);
  });

  it('404 para un puesto inexistente y 400 para un cuerpo vacío', async () => {
    expect((await api('/locations/99999', { token: admin.token, method: 'PATCH', body: { name: 'x' } })).status).toBe(404);
    expect((await api(`/locations/${pisco}`, { token: admin.token, method: 'PATCH', body: {} })).status).toBe(400);
  });
});
