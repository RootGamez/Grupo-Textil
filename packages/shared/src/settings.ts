/**
 * Ajustes del negocio (fila única en la API) y regla del tope de regateo.
 * Una sola implementación para la API (autoridad) y el POS (aviso previo).
 */
import { z } from 'zod';

/** 100 % en puntos básicos. */
export const BASIS_POINTS_FULL = 10_000;

/** Tope de regateo por defecto para un vendedor: 20 %. */
export const DEFAULT_MAX_SELLER_DISCOUNT_BP = 2_000;

export interface BusinessSettings {
  /** Descuento máximo (puntos básicos) que un vendedor puede dar sobre el precio de lista. */
  maxSellerDiscountBp: number;
  updatedAt: string;
}

export const maxSellerDiscountBpSchema = z
  .number()
  .int('el tope debe ser un número entero de puntos básicos')
  .min(0, 'el tope no puede ser negativo')
  .max(BASIS_POINTS_FULL, 'el tope no puede superar 100 %');

export const settingsUpdateSchema = z
  .object({ maxSellerDiscountBp: maxSellerDiscountBpSchema })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

/**
 * Precio mínimo por unidad que puede cobrar un vendedor: ceil(lista × (10000 − bp) / 10000).
 * Aritmética entera (sin flotantes) para que API y POS coincidan al céntimo.
 */
export function minSellerUnitCents(listUnitCents: number, maxDiscountBp: number): number {
  const numerator = listUnitCents * (BASIS_POINTS_FULL - maxDiscountBp);
  return Math.floor((numerator + BASIS_POINTS_FULL - 1) / BASIS_POINTS_FULL);
}

/** `true` si el precio real respeta el tope (lista = 0 o ausente no limita). */
export function meetsSellerDiscountCap(listUnitCents: number, unitCents: number, maxDiscountBp: number): boolean {
  return unitCents >= minSellerUnitCents(listUnitCents, maxDiscountBp);
}

/** Basis points → texto de porcentaje ("20", "12.5"). */
export function formatBasisPoints(bp: number): string {
  return String(Math.round(bp) / 100);
}
