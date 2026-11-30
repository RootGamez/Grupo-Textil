import { beforeAll, describe, expect, it } from 'vitest';
import type {
  CashSessionDetail,
  Expense,
  ExpenseListResult,
  OrderDetail,
  OrderSummaryRow,
  PaginatedResult,
  Sale,
  SaleDetail,
} from '@fa/shared';
import { api, createProduct, createWorld, openCash, type TestProduct, type World } from '../../test/ops/fixtures';

/** Firma de autoría: quién creó y quién editó por última vez cada registro operativo. */
describe('firma de autoría (createdByName / editedAt / editedByName)', () => {
  let w: World;
  let polo: TestProduct;

  beforeAll(async () => {
    w = await createWorld();
    polo = await createProduct([['M', 'Blanco']]);
    await openCash(w.seller.token);
  });

  const line = { kind: 'product', quantity: 2 };

  it('ventas: guardan y devuelven quién las creó (detalle y lista)', async () => {
    const created = await api<SaleDetail>('/sales', {
      token: w.seller.token,
      method: 'POST',
      body: { clientUuid: crypto.randomUUID(), paymentMethod: 'yape', lines: [{ ...line, variantId: polo.variantIds[0] }] },
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ createdBy: w.seller.id, createdByName: 'Test seller' });

    const list = await api<PaginatedResult<Sale>>(`/sales?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(list.body.items[0]).toMatchObject({ id: created.body.id, createdByName: 'Test seller' });
  });

  it('egresos: al crear queda el autor; al editar, el editor y la fecha de la última edición', async () => {
    const created = await api<Expense>('/expenses', {
      token: w.admin.token,
      method: 'POST',
      body: { date: '2026-02-10', amountCents: 1_000, categoryId: 1, paymentMethod: 'yape' },
    });
    expect(created.body).toMatchObject({ createdBy: w.admin.id, createdByName: 'Test admin', editedAt: null, editedBy: null, editedByName: null });

    const edited = await api<Expense>(`/expenses/${created.body.id}`, {
      token: w.owner.token,
      method: 'PATCH',
      body: { amountCents: 2_000 },
    });
    expect(edited.status).toBe(200);
    expect(edited.body).toMatchObject({ createdByName: 'Test admin', editedBy: w.owner.id, editedByName: 'Test owner' });
    expect(edited.body.editedAt).toEqual(expect.any(String));

    const list = await api<ExpenseListResult>('/expenses?from=2026-02-10&to=2026-02-10', { token: w.admin.token });
    expect(list.body.items.find((e) => e.id === created.body.id)).toMatchObject({ createdByName: 'Test admin', editedByName: 'Test owner' });
  });

  it('pedidos y abonos: autor al crear/abonar; editor al modificar, cambiar líneas o estado', async () => {
    const created = await api<OrderDetail>('/orders', {
      token: w.seller.token,
      method: 'POST',
      body: {
        clientUuid: crypto.randomUUID(),
        customerName: 'Colegio',
        lines: [{ ...line, variantId: polo.variantIds[0] }],
        initialPayment: { clientUuid: crypto.randomUUID(), amountCents: 1_000, paymentMethod: 'yape' },
      },
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ createdByName: 'Test seller', editedAt: null, editedByName: null });
    expect(created.body.payments[0]).toMatchObject({ createdByName: 'Test seller' });

    const patched = await api<OrderDetail>(`/orders/${created.body.id}`, {
      token: w.admin.token,
      method: 'PATCH',
      body: { notes: 'Entregar temprano' },
    });
    expect(patched.body).toMatchObject({ createdByName: 'Test seller', editedBy: w.admin.id, editedByName: 'Test admin' });
    expect(patched.body.editedAt).toEqual(expect.any(String));

    const status = await api<OrderDetail>(`/orders/${created.body.id}/status`, {
      token: w.owner.token,
      method: 'POST',
      body: { status: 'in_production' },
    });
    expect(status.body).toMatchObject({ editedBy: w.owner.id, editedByName: 'Test owner' });

    const list = await api<PaginatedResult<OrderSummaryRow>>(`/orders?locationId=${w.loc.id}`, { token: w.admin.token });
    expect(list.body.items.find((o) => o.id === created.body.id)).toMatchObject({
      createdByName: 'Test seller',
      editedByName: 'Test owner',
    });
  });

  it('cajas: nombre de quien abrió y de quien cerró', async () => {
    const world = await createWorld();
    const id = await openCash(world.seller.token, 1_000);
    const open = await api<CashSessionDetail>(`/cash-sessions/${id}`, { token: world.seller.token });
    expect(open.body).toMatchObject({ openedByName: 'Test seller', closedByName: null });

    const closed = await api<CashSessionDetail>(`/cash-sessions/${id}/close`, {
      token: world.admin.token,
      method: 'POST',
      body: { reconcile: false },
    });
    expect(closed.body).toMatchObject({ openedByName: 'Test seller', closedByName: 'Test admin' });

    const list = await api<PaginatedResult<CashSessionDetail>>(`/cash-sessions?locationId=${world.loc.id}`, { token: world.admin.token });
    expect(list.body.items[0]).toMatchObject({ openedByName: 'Test seller', closedByName: 'Test admin' });
  });
});
