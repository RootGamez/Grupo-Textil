import type { ExpenseCategoryRow } from '../db/opsRows';
import { badRequest } from './http-error';
import { requirePaymentMethod } from './payment-method-check';

/** La categoría debe existir y estar activa para recibir gastos nuevos o reasignados. */
export async function assertCategoryActive(db: D1Database, id: number): Promise<void> {
  const row = await db
    .prepare('SELECT * FROM expense_categories WHERE id = ?')
    .bind(id)
    .first<ExpenseCategoryRow>();
  if (!row) throw badRequest('La categoría no existe');
  if (!row.is_active) throw badRequest('La categoría está desactivada');
  if (row.parent_id !== null) {
    const parent = await db
      .prepare('SELECT is_active FROM expense_categories WHERE id = ?')
      .bind(row.parent_id)
      .first<{ is_active: number }>();
    if (!parent?.is_active) throw badRequest('La categoría principal está desactivada');
  }
}

/** El puesto del gasto (si lo hay) debe existir. */
export async function assertLocationExists(db: D1Database, locationId: number | null): Promise<void> {
  if (locationId === null) return;
  if (!(await db.prepare('SELECT id FROM locations WHERE id = ?').bind(locationId).first())) {
    throw badRequest('El puesto no existe');
  }
}

export interface ExpensePayment {
  paymentMethod: string;
  paidFromRegister: boolean;
  locationId: number | null;
}

/**
 * "Pagado de caja" exige efectivo (`is_cash`) y un puesto (de ahí sale la caja
 * abierta). Valida también que el método exista y esté activo.
 */
export async function assertExpensePayment(db: D1Database, next: ExpensePayment): Promise<void> {
  const method = await requirePaymentMethod(db, next.paymentMethod);
  if (!next.paidFromRegister) return;
  if (!method.isCash) throw badRequest('Un gasto pagado de caja debe ser en efectivo');
  if (next.locationId === null) throw badRequest('Indica el puesto del gasto pagado de caja');
}
