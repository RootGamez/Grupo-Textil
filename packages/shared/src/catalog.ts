/**
 * Utilidades puras del catálogo: slugs, orden de tallas y etiqueta de variante.
 */

export const SLUG_MAX = 80;
/** Minúsculas/dígitos separados por guiones simples, con al menos una letra. */
export const SLUG_REGEX = /^(?=.*[a-z])[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(value: string): boolean {
  return value.length <= SLUG_MAX && SLUG_REGEX.test(value);
}

/**
 * Texto libre → slug URL-safe. Si queda vacío o solo dígitos se prefija
 * "item": un slug numérico chocaría con las rutas que aceptan id numérico.
 */
export function slugify(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
  if (base === '') return 'item';
  if (/^\d+(?:-\d+)*$/.test(base)) return `item-${base}`.slice(0, SLUG_MAX).replace(/-+$/, '');
  return base;
}

/** Orden real de tallas de letra (Perú usa también tallas numéricas de niño: 2, 4, …, 16). */
const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function sizeRank(size: string): [number, number, string] {
  const normalized = size.trim().toUpperCase();
  if (normalized === '') return [0, 0, ''];
  if (/^\d+$/.test(normalized)) return [1, Number(normalized), ''];
  const letter = LETTER_SIZES.indexOf(normalized);
  if (letter >= 0) return [2, letter, ''];
  return [3, 0, normalized];
}

/** Comparador para `sort`: única ('') → numéricas → letras → resto alfabético. */
export function compareSizes(a: string, b: string): number {
  const [groupA, rankA, textA] = sizeRank(a);
  const [groupB, rankB, textB] = sizeRank(b);
  if (groupA !== groupB) return groupA - groupB;
  if (rankA !== rankB) return rankA - rankB;
  return textA.localeCompare(textB, 'es');
}

/** 'M / Blanco' (omite partes vacías). Es el snapshot `variant_label` de las líneas. */
export function variantLabel(variant: { size: string; color: string }): string {
  return [variant.size.trim(), variant.color.trim()].filter(Boolean).join(' / ');
}
