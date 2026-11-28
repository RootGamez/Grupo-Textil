import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

const app = exports.default;
const get = (path: string) => app.fetch(`https://example.com/api${path}`);

/** Humo del router real: toda la API (núcleo + operación) está montada y protegida. */
describe('src/index.ts (router real)', () => {
  it('monta los routers públicos', async () => {
    expect((await get('/public/catalog')).status).toBe(200);
    expect((await get('/public/whatsapp')).status).toBe(200);
  });

  it.each([
    '/auth/me', '/users', '/locations', '/customers', '/categories', '/products', '/services', '/fabrics',
    '/whatsapp', '/quotes', '/pos/catalog', '/inventory/stock', '/payment-methods',
    '/cash-sessions/current', '/sales', '/orders', '/expenses', '/expense-categories', '/reports/summary',
  ])('GET %s exige sesión (401)', async (path) => {
    expect((await get(path)).status).toBe(401);
  });

  it('POST /order-payments/:id/void está montado (401 sin sesión, no 404)', async () => {
    const res = await app.fetch('https://example.com/api/order-payments/1/void', { method: 'POST' });
    expect(res.status).toBe(401);
  });

  it('una ruta desconocida devuelve el sobre JSON de 404', async () => {
    const res = await get('/menu-items');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Ruta no encontrada' });
  });
});
