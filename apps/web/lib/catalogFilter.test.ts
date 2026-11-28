import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CatalogSection, Category } from "@fa/shared";
import { countItems, filterSections, normalizeText, placeholderFabric } from "./catalogFilter.ts";

const category = (id: number, slug: string, name: string): Category => ({
  id,
  kind: "product",
  slug,
  name,
  description: "",
  displayOrder: id,
  bannerImageKey: null,
  isActive: true,
  createdAt: "",
});

const sections: CatalogSection<{ name: string; description: string }>[] = [
  {
    category: category(1, "polos", "Polos"),
    items: [
      { name: "Polo jersey", description: "Algodón peinado" },
      { name: "Polo sport", description: "Poliéster" },
    ],
  },
  { category: category(2, "gorras", "Gorras"), items: [{ name: "Gorra drill", description: "Con visera" }] },
];

describe("catalogFilter", () => {
  it("normaliza tildes y mayúsculas", () => {
    assert.equal(normalizeText("  Algodón PEINADO "), "algodon peinado");
  });
  it("filtra por categoría", () => {
    assert.equal(countItems(filterSections(sections, "gorras", "")), 1);
  });
  it("busca sin tildes en nombre y descripción, y descarta secciones vacías", () => {
    const result = filterSections(sections, null, "algodon");
    assert.equal(result.length, 1);
    assert.equal(result[0]?.items[0]?.name, "Polo jersey");
  });
  it("buscar el nombre de la categoría trae todos sus ítems", () => {
    assert.equal(countItems(filterSections(sections, null, "gorras")), 1);
  });
  it("placeholder estable por categoría", () => {
    assert.equal(placeholderFabric(3), placeholderFabric(3));
  });
});
