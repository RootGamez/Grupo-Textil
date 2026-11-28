import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Customer, PaginatedResult } from '@fa/shared';
import { api, createStaff, locationId, uid, type TestUser } from '../../test/fixtures';
import type { CustomerDetail } from './customers';

describe('routes/customers', () => {
  let admin: TestUser;
  let seller: TestUser;
  let pisco: number;
  let san: number;

  beforeAll(async () => {
    pisco = await locationId('pisco-comercial');
    san = await locationId('san-clemente');
    admin = await createStaff('admin');
    seller = await createStaff('seller', pisco);
  });

  const create = (body: Record<string, unknown>, token = seller.token) =>
    api<Customer>('/customers', { token, method: 'POST', body });

  it('exige sesión; el seller puede crear y buscar (con tipo y teléfono por defecto)', async () => {
    expect((await api('/customers')).status).toBe(401);
    const tag = uid().slice(0, 8);
    const created = await create({ name: `Colegio ${tag}`, type: 'colegio', documentNumber: '20123456789' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ type: 'colegio', phone: '', organization: '' });
    const found = await api<PaginatedResult<Customer>>(`/customers?search=${tag}`, { token: seller.token });
    expect(found.body.items.map((c) => c.id)).toEqual([created.body.id]);
  });

  it('valida documento (DNI 8 / RUC 11), teléfono y nombre', async () => {
    expect((await create({ name: 'X', documentNumber: '123' })).status).toBe(400);
    expect((await create({ name: 'X', phone: 'abc' })).status).toBe(400);
    expect((await create({ name: '   ' })).status).toBe(400);
    expect((await create({ name: 'Con DNI', documentNumber: '12345678' })).status).toBe(201);
  });

  it('PATCH solo admin/owner (seller 403, sin tocar el dato); 404; la búsqueda trata % como texto literal', async () => {
    const created = await create({ name: `Edit ${uid().slice(0, 6)}` });
    const url = `/customers/${created.body.id}`;
    const denied = await api(url, { token: seller.token, method: 'PATCH', body: { notes: 'VIP' } });
    expect(denied.status).toBe(403);
    expect((await api<CustomerDetail>(url, { token: seller.token })).body.customer.notes).toBe('');
    const patched = await api<Customer>(url, { token: admin.token, method: 'PATCH', body: { notes: 'VIP' } });
    expect(patched.body.notes).toBe('VIP');
    const owner = await createStaff('owner');
    expect((await api(url, { token: owner.token, method: 'PATCH', body: { notes: 'Dueño' } })).status).toBe(200);
    expect((await api('/customers/99999', { token: admin.token, method: 'PATCH', body: { notes: 'x' } })).status).toBe(404);
    const wild = await api<PaginatedResult<Customer>>('/customers?search=%25', { token: seller.token });
    expect(wild.body.total).toBe(0);
  });

  async function insertOrder(customerId: number, location: number, status: string, total: number, paid: number): Promise<void> {
    const next = await env.DB.prepare('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM orders').first<{ n: number }>();
    const code = `PED-${String(next!.n).padStart(6, '0')}`;
    const stamp = '2026-01-01 00:00:00';
    const order = await env.DB.prepare(
      `INSERT INTO orders (number, code, location_id, customer_id, customer_name, status, list_total_cents, total_cents,
                           client_uuid, delivered_at, cancelled_at, cancel_reason)
       VALUES (?, ?, ?, ?, 'Cliente', ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
      .bind(
        next!.n, code, location, customerId, status, total, total, crypto.randomUUID(),
        status === 'delivered' ? stamp : null,
        status === 'cancelled' ? stamp : null,
        status === 'cancelled' ? 'motivo' : null,
      )
      .first<{ id: number }>();
    if (paid > 0) {
      await env.DB.prepare(
        "INSERT INTO order_payments (order_id, location_id, amount_cents, payment_method, client_uuid) VALUES (?, ?, ?, 'yape', ?)",
      )
        .bind(order!.id, location, paid, crypto.randomUUID())
        .run();
    }
  }

  it('GET /:id trae ventas, pedidos y saldo por cobrar (solo pedidos abiertos con saldo)', async () => {
    const customer = (await create({ name: `Saldo ${uid().slice(0, 6)}` })).body;
    await insertOrder(customer.id, pisco, 'pending', 10000, 4000); // saldo 6000
    await insertOrder(customer.id, san, 'ready', 5000, 0); // saldo 5000 (otro puesto)
    await insertOrder(customer.id, pisco, 'delivered', 3000, 0); // cerrado: no cuenta
    await insertOrder(customer.id, pisco, 'cancelled', 2000, 0); // cancelado: no cuenta

    const asAdmin = await api<CustomerDetail>(`/customers/${customer.id}`, { token: admin.token });
    expect(asAdmin.body.orders).toHaveLength(4);
    expect(asAdmin.body.balanceCents).toBe(11000);
    expect(asAdmin.body.orders.find((o) => o.status === 'pending')).toMatchObject({ paidCents: 4000, balanceCents: 6000 });

    // El vendedor solo ve lo de su puesto.
    const asSeller = await api<CustomerDetail>(`/customers/${customer.id}`, { token: seller.token });
    expect(asSeller.body.orders.every((o) => o.locationId === pisco)).toBe(true);
    expect(asSeller.body.balanceCents).toBe(6000);
    expect((await api('/customers/99999', { token: admin.token })).status).toBe(404);
  });
});
