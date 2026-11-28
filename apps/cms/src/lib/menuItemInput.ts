/** Arma el payload de `POST/PATCH /menu-items` a partir del estado del formulario de ítem. */
import type { CreateMenuItemInput } from '@fa/shared';
import { slugify } from './slug';

export type MenuItemPayload = CreateMenuItemInput;

export interface MenuItemFormValues {
  categoryId: number;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  slug: string | undefined;
  hasSizes: boolean;
  /** Precio propio (categorías sin tamaños). */
  price: number | null;
  /** Overrides por tamaño de pizza (categorías con tamaños). */
  overrides: ReadonlyMap<number, number | null>;
  isFeatured: boolean;
  isActive: boolean;
}

function sizeOverrides(overrides: ReadonlyMap<number, number | null>): Array<{ sizeId: number; price: number }> {
  return [...overrides.entries()]
    .filter((entry): entry is [number, number] => entry[1] != null && entry[1] > 0)
    .map(([sizeId, price]) => ({ sizeId, price }));
}

function priceFields(v: MenuItemFormValues): Pick<CreateMenuItemInput, 'price' | 'priceOverrides'> {
  // Invariante BLUEPRINT §4.2: con tamaños el ítem no lleva price propio.
  if (v.hasSizes) return { price: null, priceOverrides: sizeOverrides(v.overrides) };
  return { price: v.price };
}

export function buildMenuItemInput(v: MenuItemFormValues): MenuItemPayload {
  return {
    categoryId: v.categoryId,
    nameEs: v.nameEs.trim(),
    nameEn: v.nameEn.trim(),
    descriptionEs: v.descriptionEs.trim(),
    descriptionEn: v.descriptionEn.trim(),
    slug: v.slug ?? slugify(v.nameEs),
    ...priceFields(v),
    isFeatured: v.isFeatured,
    isActive: v.isActive,
  };
}
