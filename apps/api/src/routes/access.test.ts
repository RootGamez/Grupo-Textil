import { beforeAll, describe, expect, it } from 'vitest';
import type { PaymentMethod } from '@fa/shared';
import { api, createStaff, locationId, type TestUser } from '../../test/fixtures';

/** Matriz de roles de DOMAIN.md §2 sobre las rutas de personas, catálogo, web e inventario. */
describe('matriz de acceso por rol', () => {
  let owner: TestUser;
  let admin: TestUser;
  let seller: TestUser;

  beforeAll(async () => {
    owner = await createStaff('owner');
    admin = await createStaff('admin');
    seller = await createStaff('seller', await locationId('pisco-servicios'));
  });

  const adminOnly: Array<[string, string, unknown?]> = [
    ['GET', '/categories'],
    ['POST', '/categories', {}],
    ['PATCH', '/categories/1', {}],
    ['DELETE', '/categories/1'],
    ['GET', '/products'],
    ['POST', '/products', {}],
    ['GET', '/products/1'],
    ['PATCH', '/products/1', {}],
    ['PUT', '/products/1/tiers', []],
    ['POST', '/products/1/variants', {}],
    ['PATCH', '/variants/1', {}],
    ['DELETE', '/products/1'],
    ['GET', '/services'],
    ['POST', '/services', {}],
    ['PUT', '/services/1/tiers', []],
    ['POST', '/services/1/option-groups', {}],
    ['PATCH', '/option-groups/1', {}],
    ['POST', '/option-groups/1/options', {}],
    ['PATCH', '/service-options/1', {}],
    ['PATCH', '/product-media/1', {}],
    ['DELETE', '/service-media/1'],
    ['GET', '/fabrics'],
    ['POST', '/fabrics', {}],
    ['GET', '/whatsapp'],
    ['PATCH', '/whatsapp', {}],
    ['GET', '/quotes'],
    ['PATCH', '/quotes/1', {}],
    ['POST', '/locations', {}],
    ['PATCH', '/locations/1', {}],
    ['POST', '/inventory/production', {}],
    ['POST', '/inventory/transfers', {}],
    ['POST', '/inventory/adjustments', {}],
    ['POST', '/inventory/returns', {}],
  ];

  it.each(adminOnly)('el vendedor no entra a %s %s (403)', async (method, path, body) => {
    expect((await api(path, { token: seller.token, method, body })).status).toBe(403);
  });

  it.each(adminOnly)('anónimo recibe 401 en %s %s', async (method, path, body) => {
    expect((await api(path, { method, body })).status).toBe(401);
  });

  it('GET /users y todo /users/* es solo del owner', async () => {
    for (const token of [seller.token, admin.token]) {
      expect((await api('/users', { token })).status).toBe(403);
      expect((await api('/users', { token, method: 'POST', body: {} })).status).toBe(403);
      expect((await api('/users/1', { token, method: 'PATCH', body: {} })).status).toBe(403);
      expect((await api('/users/1', { token, method: 'DELETE' })).status).toBe(403);
    }
    expect((await api('/users', { token: owner.token })).status).toBe(200);
  });

  it('owner y admin pasan las rutas de back-office (no dan 401/403)', async () => {
    for (const token of [owner.token, admin.token]) {
      for (const path of ['/categories', '/products', '/services', '/fabrics', '/whatsapp', '/quotes', '/inventory/stock']) {
        expect((await api(path, { token })).status).toBe(200);
      }
    }
  });

  it('las rutas de lectura para todo el staff están abiertas al vendedor', async () => {
    for (const path of ['/locations', '/customers', '/inventory/stock', '/inventory/movements', '/payment-methods', '/auth/me']) {
      expect((await api(path, { token: seller.token })).status).toBe(200);
    }
  });

  it('GET /payment-methods: exige sesión y devuelve los métodos activos ordenados con isCash', async () => {
    expect((await api('/payment-methods')).status).toBe(401);
    const res = await api<PaymentMethod[]>('/payment-methods', { token: seller.token });
    expect(res.body.map((m) => [m.key, m.isCash])).toEqual([
      ['efectivo', true],
      ['yape', false],
      ['plin', false],
      ['transferencia', false],
      ['tarjeta', false],
    ]);
  });

  it('las rutas públicas no piden sesión y la API desconocida da 404 con el sobre JSON', async () => {
    for (const path of ['/public/catalog', '/public/fabrics', '/public/whatsapp']) {
      expect((await api(path)).status).toBe(200);
    }
    const missing = await api<{ error: string }>('/no-existe');
    expect(missing).toMatchObject({ status: 404, body: { error: 'Ruta no encontrada' } });
  });
});
