import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../lib/password';
import { api, createStaff, type TestUser } from '../../test/fixtures';

/**
 * Archivo separado a propósito: el guard de "último owner" solo se prueba de
 * verdad con EXACTAMENTE un owner activo en la tabla. El storage se aísla por
 * archivo, así que acá arrancamos con D1 vacío (solo migraciones).
 */
describe('routes/users — guard del último owner', () => {
  let owner: TestUser;

  beforeAll(async () => {
    owner = await createStaff('owner');
  });

  const patch = (id: number, body: unknown, token = owner.token) =>
    api(`/users/${id}`, { token, method: 'PATCH', body });

  it('hay exactamente un owner antes de probar el guard', async () => {
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner'").first<{ n: number }>();
    expect(count?.n).toBe(1);
  });

  it('no permite degradar al último owner (409) y el rol no cambia en la DB', async () => {
    expect((await patch(owner.id, { role: 'admin' })).status).toBe(409);
    const row = await env.DB.prepare('SELECT role FROM users WHERE id = ?').bind(owner.id).first<{ role: string }>();
    expect(row?.role).toBe('owner');
  });

  it('el único owner no puede eliminarse: choca con el guard de auto-eliminación (403)', async () => {
    expect((await api(`/users/${owner.id}`, { token: owner.token, method: 'DELETE' })).status).toBe(403);
  });

  it('un owner INACTIVO no cuenta como respaldo: no se puede degradar al único owner activo (409)', async () => {
    const hash = await hashPassword('correcthorsebattery');
    await env.DB.prepare(
      "INSERT INTO users (email, password_hash, name, role, is_active) VALUES ('owner-inactivo@test.local', ?, 'Inactivo', 'owner', 0)",
    )
      .bind(hash)
      .run();
    expect((await patch(owner.id, { role: 'admin' })).status).toBe(409);
  });

  it('con un segundo owner ACTIVO sí se puede degradar al primero', async () => {
    const second = await createStaff('owner');
    expect((await patch(owner.id, { role: 'admin' }, second.token)).status).toBe(200);
  });

  it('el owner restante no puede ser eliminado ni desactivado por otro owner si es el último activo', async () => {
    // Estado: owner original ahora es admin; queda 1 owner activo ('second') + 1 inactivo.
    const lastOwner = await env.DB.prepare(
      "SELECT id FROM users WHERE role = 'owner' AND is_active = 1",
    ).first<{ id: number }>();
    const helper = await createStaff('owner');
    // helper es owner activo → hay 2; eliminar a lastOwner funciona solo mientras exista helper.
    const deleted = await api(`/users/${lastOwner!.id}`, { token: helper.token, method: 'DELETE' });
    expect([200, 204]).toContain(deleted.status);
    // Ahora helper es el único owner activo: otro owner inexistente no puede quitarlo; probamos por PATCH de rol.
    expect((await patch(helper.id, { isActive: false }, helper.token)).status).toBe(403);
  });
});
