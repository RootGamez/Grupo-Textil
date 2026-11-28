import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateQuote } from "@fa/shared";
import {
  addItem,
  parseStoredItems,
  productItemKey,
  removeItem,
  serializeItems,
  serviceItemKey,
  setItemQuantity,
  toApiLines,
  toQuoteLineInputs,
  totalUnits,
  type ProductQuoteItem,
  type QuoteItem,
  type ServiceQuoteItem,
} from "./quoteStore.ts";

const tiers = [
  { minQty: 1, unitPriceCents: 2500 },
  { minQty: 12, unitPriceCents: 2000 },
];

const polo = (variantId: number, quantity: number, label = "M"): ProductQuoteItem => ({
  kind: "product",
  key: productItemKey(variantId),
  productId: 1,
  variantId,
  variantLabel: label,
  slug: "polo",
  name: "Polo",
  quantity,
  tiers,
});

const bordado = (optionIds: number[], quantity: number): ServiceQuoteItem => ({
  kind: "service",
  key: serviceItemKey(7, optionIds),
  serviceId: 7,
  optionIds,
  options: optionIds.map((id) => ({ optionId: id, groupName: "Técnica", label: `Op ${id}`, surchargeCents: 100 })),
  slug: "bordado",
  name: "Bordado",
  quantity,
  tiers: [{ minQty: 1, unitPriceCents: 500 }],
});

describe("addItem / setItemQuantity / removeItem", () => {
  it("suma cantidades de la misma variante sin mutar", () => {
    const first = [polo(10, 3)];
    const next = addItem(first, polo(10, 4));
    assert.equal(next[0]?.quantity, 7);
    assert.equal(first[0]?.quantity, 3);
  });
  it("agrega variantes distintas como líneas separadas", () => {
    assert.equal(addItem([polo(10, 1)], polo(11, 1, "L")).length, 2);
  });
  it("la clave de servicio no depende del orden de las opciones", () => {
    assert.equal(serviceItemKey(7, [3, 1]), serviceItemKey(7, [1, 3]));
  });
  it("acota la cantidad y elimina líneas", () => {
    const items = setItemQuantity([polo(10, 1)], productItemKey(10), 999999);
    assert.equal(items[0]?.quantity, 10000);
    assert.deepEqual(removeItem(items, productItemKey(10)), []);
  });
  it("no pasa del máximo de líneas", () => {
    let items: QuoteItem[] = [];
    for (let i = 1; i <= 35; i += 1) items = addItem(items, polo(i, 1));
    assert.equal(items.length, 30);
  });
});

describe("estimación con cantidad total por producto", () => {
  it("6 M + 6 L reciben el precio de 12", () => {
    const items = [polo(10, 6), polo(11, 6, "L")];
    const quote = estimateQuote(toQuoteLineInputs(items));
    assert.equal(quote.lines[0]?.unitPriceCents, 2000);
    assert.equal(quote.totalCents, 24000);
    assert.equal(totalUnits(items), 12);
  });
  it("servicio: escala + recargos y líneas sin precio", () => {
    const quote = estimateQuote(toQuoteLineInputs([bordado([1, 2], 10), { ...polo(10, 1), tiers: [] }]));
    assert.equal(quote.lines[0]?.unitPriceCents, 700);
    assert.equal(quote.hasUnpricedLines, true);
    assert.equal(quote.totalCents, 7000);
  });
});

describe("toApiLines", () => {
  it("solo manda ids y cantidades", () => {
    assert.deepEqual(toApiLines([polo(10, 2), bordado([2, 1], 5)]), [
      { kind: "product", productId: 1, variantId: 10, quantity: 2 },
      { kind: "service", serviceId: 7, optionIds: [2, 1], quantity: 5 },
    ]);
  });
});

describe("persistencia", () => {
  it("ida y vuelta", () => {
    const items = [polo(10, 2), bordado([1], 3)];
    assert.deepEqual(parseStoredItems(serializeItems(items)), items);
  });
  it("descarta JSON roto, no-arrays y líneas inválidas", () => {
    assert.deepEqual(parseStoredItems(null), []);
    assert.deepEqual(parseStoredItems("{no json"), []);
    assert.deepEqual(parseStoredItems('{"a":1}'), []);
    const mixed = JSON.stringify([polo(10, 2), { kind: "product", quantity: -1 }, "x"]);
    assert.equal(parseStoredItems(mixed).length, 1);
  });
});
