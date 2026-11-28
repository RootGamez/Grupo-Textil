import { badRequest } from './http-error';

export interface PaymentMethodInfo {
  key: string;
  isCash: boolean;
}

/** Método de pago activo (400 si no existe o está desactivado) con su bandera de efectivo. */
export async function requirePaymentMethod(db: D1Database, key: string): Promise<PaymentMethodInfo> {
  const row = await db
    .prepare('SELECT key, is_cash FROM payment_methods WHERE key = ? AND is_active = 1')
    .bind(key)
    .first<{ key: string; is_cash: number }>();
  if (!row) throw badRequest('Método de pago inválido o inactivo');
  return { key: row.key, isCash: row.is_cash === 1 };
}
