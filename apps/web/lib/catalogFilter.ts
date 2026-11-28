/**
 * Búsqueda y filtro del catálogo (puro, sin React). La búsqueda ignora
 * mayúsculas y tildes y mira nombre, descripción y nombre de la categoría.
 */
import type { CatalogSection } from "@fa/shared";

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

interface Searchable {
  name: string;
  description: string;
}

export function filterSections<T extends Searchable>(
  sections: readonly CatalogSection<T>[],
  categorySlug: string | null,
  query: string,
): CatalogSection<T>[] {
  const needle = normalizeText(query);
  return sections
    .filter((section) => categorySlug === null || section.category.slug === categorySlug)
    .map((section) => {
      if (needle === "") return section;
      const categoryName = normalizeText(section.category.name);
      const items = section.items.filter(
        (item) =>
          categoryName.includes(needle) ||
          normalizeText(item.name).includes(needle) ||
          normalizeText(item.description).includes(needle),
      );
      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);
}

export const countItems = (sections: readonly { items: readonly unknown[] }[]): number =>
  sections.reduce((sum, section) => sum + section.items.length, 0);

/** Telas que se rotan como placeholder cuando un ítem no tiene foto. */
const PLACEHOLDER_FABRICS = [
  "jersey-w", "denim", "felt", "poly", "canvas", "rib", "drill", "interlock",
  "pique", "terry", "gingham", "jersey-l", "felpa", "taslan", "jersey-b", "franela",
] as const;

/** Tela estable por categoría (misma categoría = misma tela en toda la web). */
export function placeholderFabric(categoryId: number): string {
  return PLACEHOLDER_FABRICS[Math.abs(categoryId) % PLACEHOLDER_FABRICS.length] ?? "jersey-w";
}
