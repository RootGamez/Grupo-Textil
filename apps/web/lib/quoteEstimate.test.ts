import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildQuoteMessage,
  buildWhatsAppUrl,
  estimate,
  formatSoles,
  tierFor,
  tierIndexFor,
} from "./quoteEstimate.ts";

const tiers = [
  { minQty: 1, unitPriceCents: 2500 },
  { minQty: 12, unitPriceCents: 2000 },
  { minQty: 50, unitPriceCents: 1700 },
];

describe("tierFor", () => {
  it("usa el primer tramo para cantidades bajas", () => {
    assert.equal(tierFor(tiers, 1).unitPriceCents, 2500);
    assert.equal(tierFor(tiers, 11).unitPriceCents, 2500);
  });
  it("cambia de tramo exactamente en el mínimo", () => {
    assert.equal(tierFor(tiers, 12).unitPriceCents, 2000);
    assert.equal(tierFor(tiers, 49).unitPriceCents, 2000);
    assert.equal(tierFor(tiers, 50).unitPriceCents, 1700);
    assert.equal(tierIndexFor(tiers, 500), 2);
  });
  it("no depende del orden de entrada", () => {
    assert.equal(tierFor([...tiers].reverse(), 20).unitPriceCents, 2000);
    assert.equal(tierIndexFor([...tiers].reverse(), 20), 1);
  });
  it("falla sin tramos", () => {
    assert.throws(() => tierFor([], 1));
  });
});

describe("estimate", () => {
  it("calcula unitario, total y ahorro en céntimos", () => {
    assert.deepEqual(estimate(tiers, 24), { unitCents: 2000, totalCents: 48000, savingsCents: 12000 });
  });
  it("no ahorra en el primer tramo", () => {
    assert.equal(estimate(tiers, 3).savingsCents, 0);
  });
  it("normaliza cantidades inválidas a 1", () => {
    assert.equal(estimate(tiers, 0).totalCents, 2500);
    assert.equal(estimate(tiers, 2.9).totalCents, 5000);
  });
});

describe("formatSoles / mensajes", () => {
  it("formatea enteros y decimales", () => {
    const plain = (text: string): string => text.replace(new RegExp(String.fromCharCode(160), "g"), " ");
    assert.equal(plain(formatSoles(2500)), "S/ 25");
    assert.equal(plain(formatSoles(2550)), "S/ 25.50");
  });
  it("arma el mensaje y el enlace", () => {
    const msg = buildQuoteMessage({ productName: "Polo", qty: 24, unitCents: 2000, totalCents: 48000 });
    assert.match(msg, /Total aproximado: S\/\s480/);
    assert.match(msg, /Precio aproximado, sujeto a confirmación/);
    const url = buildWhatsAppUrl("51999", msg);
    assert.ok(url.startsWith("https://wa.me/51999?text="));
    assert.equal(decodeURIComponent(url.split("text=")[1] ?? ""), msg);
  });
});
