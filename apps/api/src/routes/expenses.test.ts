import { beforeAll, describe, expect, it } from 'vitest';
import type { CashSessionDetail, Expense, ExpenseListResult, ExpenseSummary } from '@fa/shared';
import { api, createWorld, openCash, type World } from '../../test/ops/fixtures';

describe('routes/expenses', () => {
  let w: World;
  let sessionId: number;
  const CATEGORY = 1; // 'Telas' (0003_reference_data)

  beforeAll(async () => {
    w = await createWorld();
    sessionId = await openCash(w.seller.token, 20_000);
  });

  const create = (body: Record<string, unknown>, token = w.admin.token) =>
    api<Expense & { error?: string }>('/expenses', {
      token,
      method: 'POST',
      body: { date: '2026-02-10', amountCents: 1_000, categoryId: CATEGORY, paymentMethod: 'yape', ...body },
    });

  it('anónimo 401; seller 403 en todas las rutas', async () => {
    expect((await api('/expenses')).status).toBe(401);
    for (const [method, path] of [['GET', '/expenses'], ['POST', '/expenses'], ['GET', '/expenses/summary'], ['PATCH', '/expenses/1'], ['DELETE', '/expenses/1']] as const) {
      expect((await api(path, { token: w.seller.token, method, body: method === 'GET' ? undefined : {} })).status).toBe(403);
    }
  });

  it('crea gasto general y de un puesto; valida categoría, puesto y método', async () => {
    const general = await create({});
    expect(general.status).toBe(201);
    expect(general.body).toMatchObject({ locationId: null, paidFromRegister: false, sessionId: null, createdBy: w.admin.id });
    const local = await create({ locationId: w.loc.id });
    expect(local.body.locationId).toBe(w.loc.id);
    expect((await create({ categoryId: 999_999 })).status).toBe(400);
    expect((await create({ locationId: 999_999 })).status).toBe(400);
    expect((await create({ paymentMethod: 'bitcoin' })).status).toBe(400);
    expect((await create({ amountCents: 0 })).status).toBe(400);
  });

  it('pagado de caja: exige efectivo, puesto y caja abierta; descuenta del efectivo esperado', async () => {
    expect((await create({ paidFromRegister: true, locationId: w.loc.id })).status).toBe(400); // yape
    expect((await create({ paidFromRegister: true, paymentMethod: 'efectivo' })).status).toBe(400); // sin puesto
    const noBox = await create({ paidFromRegister: true, paymentMethod: 'efectivo', locationId: w.other.id });
    expect(noBox.status).toBe(409);

    const ok = await create({ paidFromRegister: true, paymentMethod: 'efectivo', locationId: w.loc.id, amountCents: 3_000 });
    expect(ok.status).toBe(201);
    expect(ok.body.sessionId).toBe(sessionId);
    const live = await api<CashSessionDetail>(`/cash-sessions/${sessionId}`, { token: w.seller.token });
    expect(live.body.summary).toMatchObject({ cashExpensesCents: 3_000, expectedCashCents: 17_000 });
  });

  it('lista con filtros, total y totales por día; el resumen agrupa por categoría', async () => {
    const world = await createWorld();
    await create({ locationId: world.loc.id, date: '2026-03-01', amountCents: 1_000, description: 'hilo blanco' });
    await create({ locationId: world.loc.id, date: '2026-03-01', amountCents: 2_000, description: 'botones' });
    await create({ locationId: world.loc.id, date: '2026-03-02', amountCents: 4_000, description: 'tela' });
    await create({ locationId: world.other.id, date: '2026-03-02', amountCents: 9_999 });

    const list = await api<ExpenseListResult>(`/expenses?locationId=${world.loc.id}&from=2026-03-01&to=2026-03-02`, { token: w.admin.token });
    expect(list.body).toMatchObject({ total: 3, totalCents: 7_000 });
    expect(list.body.dayTotals).toEqual([
      { date: '2026-03-02', totalCents: 4_000 },
      { date: '2026-03-01', totalCents: 3_000 },
    ]);
    const search = await api<ExpenseListResult>(`/expenses?locationId=${world.loc.id}&q=hilo`, { token: w.admin.token });
    expect(search.body.total).toBe(1);

    const summary = await api<ExpenseSummary>(`/expenses/summary?locationId=${world.loc.id}`, { token: w.admin.token });
    expect(summary.body).toMatchObject({ count: 3, totalCents: 7_000 });
    expect(summary.body.byCategory[0]).toMatchObject({ categoryId: CATEGORY, totalCents: 7_000 });
    expect((await api('/expenses?from=2026-13-01', { token: w.admin.token })).status).toBe(400);
  });

  it('PATCH: ligar a caja abierta, cambiar monto, dejar de ser de caja; no cambia el puesto de uno de caja', async () => {
    const world = await createWorld();
    const box = await openCash(world.seller.token);
    const exp = await create({ locationId: world.loc.id, paymentMethod: 'efectivo', amountCents: 500 });
    const linked = await api<Expense>(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'PATCH', body: { paidFromRegister: true } });
    expect(linked.body).toMatchObject({ paidFromRegister: true, sessionId: box });
    const moved = await api(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'PATCH', body: { locationId: world.other.id } });
    expect(moved.status).toBe(409);
    const unlinked = await api<Expense>(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'PATCH', body: { paidFromRegister: false, amountCents: 800 } });
    expect(unlinked.body).toMatchObject({ paidFromRegister: false, sessionId: null, amountCents: 800 });
    expect((await api(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'PATCH', body: {} })).status).toBe(400);
  });

  it('DELETE es lógico: sale del listado y del efectivo esperado; segundo borrado 404', async () => {
    const world = await createWorld();
    const box = await openCash(world.seller.token, 10_000);
    const exp = await create({ locationId: world.loc.id, paymentMethod: 'efectivo', paidFromRegister: true, amountCents: 2_000 });
    expect((await api<CashSessionDetail>(`/cash-sessions/${box}`, { token: world.seller.token })).body.summary.expectedCashCents).toBe(8_000);
    expect((await api(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'DELETE' })).status).toBe(200);
    expect((await api<CashSessionDetail>(`/cash-sessions/${box}`, { token: world.seller.token })).body.summary.expectedCashCents).toBe(10_000);
    const list = await api<ExpenseListResult>(`/expenses?locationId=${world.loc.id}`, { token: w.admin.token });
    expect(list.body.total).toBe(0);
    expect((await api(`/expenses/${exp.body.id}`, { token: w.admin.token, method: 'DELETE' })).status).toBe(404);
  });
});
