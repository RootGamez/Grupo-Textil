import { DEFAULT_MAX_SELLER_DISCOUNT_BP, isAdminRole, type BusinessSettings } from '@fa/shared';
import type { AuthUser } from '../env';
import { notFound } from './http-error';

export interface SettingsRow {
  id: number;
  max_seller_discount_bp: number;
  updated_at: string;
}

export const mapSettings = (row: SettingsRow): BusinessSettings => ({
  maxSellerDiscountBp: row.max_seller_discount_bp,
  updatedAt: row.updated_at,
});

/** Fila única de ajustes (id = 1, la crea la migración 0004). */
export async function loadSettings(db: D1Database): Promise<SettingsRow> {
  const row = await db.prepare('SELECT * FROM business_settings WHERE id = 1').first<SettingsRow>();
  if (!row) throw notFound('Ajustes del negocio no inicializados');
  return row;
}

/**
 * Tope de regateo (puntos básicos) que aplica a quien vende: el de los ajustes
 * para un seller; `null` (sin tope) para owner/admin.
 */
export async function discountCapFor(db: D1Database, user: AuthUser): Promise<number | null> {
  if (isAdminRole(user.role)) return null;
  const row = await db
    .prepare('SELECT max_seller_discount_bp FROM business_settings WHERE id = 1')
    .first<{ max_seller_discount_bp: number }>();
  return row?.max_seller_discount_bp ?? DEFAULT_MAX_SELLER_DISCOUNT_BP;
}
