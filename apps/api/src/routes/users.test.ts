import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { User } from '@fa/shared';
import { api, createStaff, locationId, type TestUser } from '../../test/fixtures';

const validUser = (overrides: Record<string, unknown> = {}) => ({
  email: `nuevo-${crypto.randomUUID()}@test.local`,
  password: 'correcthorsebattery',
  name: 'Nuevo Usuario',
  role: 'admin',
  ...overrides,
});

describe('routes/users (solo-owner)', () => {
  let owner: TestUser;
  let admin: TestUser;
  let seller: TestUser;
  let pisco: number;

  beforeAll(async () => {
    pisco = await locationId('pisco-comercial');
    owner = await createStaff('owner');
    admin = await createStaff('admin');
    seller = await createStaff('seller', pisco);
  });

  it('rechaza sin token (401), a un admin (403) y a un seller (403)', async () => {
    expect((await api('/users')).status).toBe(401);
    expect((await api('/users', { token: admin.token })).status).toBe(403);
    expect((await api('/users', { token: seller.token })).status).toBe(403);
  });

  it('el owner lista usuarios sin filtrar el hash de la contraseña', async () => {
    const res = await api<Array<User & { passwordHash?: string }>>('/users', { token: owner.token });
    expect(res.status).toBe(200);
    expect(res.body.some((u) => u.email === owner.email)).toBe(true);
    expect(res.body[0]?.passwordHash).toBeUndefined();
  });

  it('crea un admin y rechaza un email repetido (409)', async () => {
    const body = validUser();
    const created = await api<User>('/users', { token: owner.token, method: 'POST', body });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ role: 'admin', locationId: null, isActive: true });
    expect((await api('/users', { token: owner.token, method: 'POST', body })).status).toBe(409);
  });

  it('un seller exige puesto: sin locationId 400, con puesto inexistente 400, con puesto válido 201', async () => {
    const without = await api('/users', { token: owner.token, method: 'POST', body: validUser({ role: 'seller' }) });
    const ghost = await api('/users', { token: owner.token, method: 'POST', body: validUser({ role: 'seller', locationId: 99999 }) });
    const ok = await api<User>('/users', { token: owner.token, method: 'POST', body: validUser({ role: 'seller', locationId: pisco }) });
    expect(without.status).toBe(400);
    expect(ghost.status).toBe(400);
    expect(ok.status).toBe(201);
    expect(ok.body.locationId).toBe(pisco);
  });

  it('pasar a seller sin puesto en la fila falla (400); con puesto funciona', async () => {
    const target = await createStaff('admin');
    const fail = await api(`/users/${target.id}`, { token: owner.token, method: 'PATCH', body: { role: 'seller' } });
    const ok = await api<User>(`/users/${target.id}`, { token: owner.token, method: 'PATCH', body: { role: 'seller', locationId: pisco } });
    expect(fail.status).toBe(400);
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ role: 'seller', locationId: pisco });
  });

  it('cambiar la contraseña invalida las sesiones viejas del usuario', async () => {
    const target = await createStaff('admin');
    const res = await api(`/users/${target.id}`, { token: owner.token, method: 'PATCH', body: { password: 'nuevacontrasena123' } });
    expect(res.status).toBe(200);
    expect((await api('/auth/me', { token: target.token })).status).toBe(401);
  });

  it('desactivar un usuario invalida su JWT y bloquea su login; reactivar permite entrar otra vez', async () => {
    const target = await createStaff('admin');
    const off = await api<User>(`/users/${target.id}`, { token: owner.token, method: 'PATCH', body: { isActive: false } });
    expect(off.body.isActive).toBe(false);
    expect((await api('/auth/me', { token: target.token })).status).toBe(401);
    const login = await api('/auth/login', { method: 'POST', body: { email: target.email, password: 'correcthorsebattery' } });
    expect(login.status).toBe(403);
    await api(`/users/${target.id}`, { token: owner.token, method: 'PATCH', body: { isActive: true } });
    expect((await api('/auth/login', { method: 'POST', body: { email: target.email, password: 'correcthorsebattery' } })).status).toBe(200);
  });

  it('no permite que el owner se desactive o se elimine a sí mismo (403)', async () => {
    expect((await api(`/users/${owner.id}`, { token: owner.token, method: 'PATCH', body: { isActive: false } })).status).toBe(403);
    expect((await api(`/users/${owner.id}`, { token: owner.token, method: 'DELETE' })).status).toBe(403);
  });

  it('elimina de verdad a un usuario sin historial (204)', async () => {
    const target = await createStaff('admin');
    expect((await api(`/users/${target.id}`, { token: owner.token, method: 'DELETE' })).status).toBe(204);
    const row = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(target.id).first();
    expect(row).toBeNull();
  });

  it('con historial NO borra: desactiva (200 deactivated) y sube token_version', async () => {
    const target = await createStaff('seller', pisco);
    await env.DB.prepare(
      "INSERT INTO cash_sessions (location_id, opened_by, opening_cash_cents, closed_at) VALUES (?, ?, 0, datetime('now'))",
    )
      .bind(pisco, target.id)
      .run();
    const res = await api<{ deactivated: boolean }>(`/users/${target.id}`, { token: owner.token, method: 'DELETE' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deactivated: true });
    const row = await env.DB.prepare('SELECT is_active, token_version FROM users WHERE id = ?')
      .bind(target.id)
      .first<{ is_active: number; token_version: number }>();
    expect(row).toMatchObject({ is_active: 0, token_version: 1 });
  });
});
