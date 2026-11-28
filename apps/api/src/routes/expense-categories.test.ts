import { beforeAll, describe, expect, it } from 'vitest';
import type { ExpenseCategory, ExpenseCategoryNode } from '@fa/shared';
import { api, createWorld, type World } from '../../test/ops/fixtures';

describe('routes/expense-categories', () => {
  let w: World;
  const unique = (label: string) => `${label} ${crypto.randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    w = await createWorld();
  });

  const create = (body: unknown, token = w.admin.token) =>
    api<ExpenseCategory & { error?: string }>('/expense-categories', { token, method: 'POST', body });
  const patch = (id: number, body: unknown, token = w.admin.token) =>
    api<ExpenseCategory & { error?: string }>(`/expense-categories/${id}`, { token, method: 'PATCH', body });

  it('anónimo 401 y seller 403', async () => {
    expect((await api('/expense-categories')).status).toBe(401);
    expect((await api('/expense-categories', { token: w.seller.token })).status).toBe(403);
    expect((await create({ name: 'x' }, w.seller.token)).status).toBe(403);
  });

  it('GET devuelve el árbol con las categorías de referencia (0003)', async () => {
    const tree = await api<ExpenseCategoryNode[]>('/expense-categories', { token: w.admin.token });
    expect(tree.status).toBe(200);
    expect(tree.body.map((n) => n.name)).toContain('Telas');
  });

  it('crea raíz y subcategoría; el nombre no se repite bajo el mismo padre (409)', async () => {
    const name = unique('Marketing');
    const root = await create({ name, color: '#1687cf' });
    expect(root.status).toBe(201);
    expect(root.body).toMatchObject({ name, parentId: null, color: '#1687cf', isActive: true });
    expect((await create({ name: name.toUpperCase() })).status).toBe(409);

    const child = await create({ name: 'Volantes', parentId: root.body.id });
    expect(child.status).toBe(201);
    expect((await create({ name: 'Volantes', parentId: root.body.id })).status).toBe(409);
    const tree = await api<ExpenseCategoryNode[]>('/expense-categories', { token: w.admin.token });
    expect(tree.body.find((n) => n.id === root.body.id)!.children.map((c) => c.id)).toEqual([child.body.id]);
  });

  it('solo dos niveles y color válido (400)', async () => {
    const root = await create({ name: unique('Raíz') });
    const child = await create({ name: 'Hija', parentId: root.body.id });
    expect((await create({ name: 'Nieta', parentId: child.body.id })).status).toBe(400);
    expect((await create({ name: unique('Color'), color: 'rojo' })).status).toBe(400);
    expect((await patch(root.body.id, { parentId: root.body.id })).status).toBe(400);
  });

  it('PATCH renombra y desactiva; una categoría desactivada no recibe gastos nuevos', async () => {
    const cat = await create({ name: unique('Temporal') });
    const renamed = await patch(cat.body.id, { name: unique('Renombrada'), isActive: false });
    expect(renamed.body.isActive).toBe(false);
    const expense = await api('/expenses', {
      token: w.admin.token,
      method: 'POST',
      body: { date: '2026-01-05', amountCents: 500, categoryId: cat.body.id, paymentMethod: 'yape' },
    });
    expect(expense.status).toBe(400);
    expect((await patch(999_999, { name: 'x' })).status).toBe(404);
  });
});
