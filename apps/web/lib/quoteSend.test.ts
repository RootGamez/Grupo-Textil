import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { productItemKey, type ProductQuoteItem } from "./quoteStore.ts";
import { sendQuote, type SendQuoteDeps } from "./quoteSend.ts";

const item: ProductQuoteItem = {
  kind: "product",
  key: productItemKey(10),
  productId: 1,
  variantId: 10,
  variantLabel: "M",
  slug: "polo",
  name: "Polo",
  quantity: 12,
  tiers: [
    { minQty: 1, unitPriceCents: 2500 },
    { minQty: 12, unitPriceCents: 2000 },
  ],
};

const input = { items: [item], customerName: "Ana", phone: "999 111 222", note: "Para el colegio" };

const baseDeps: SendQuoteDeps = {
  createQuote: async () => {
    throw new Error("sin red");
  },
  fetchWhatsappConfig: async () => ({ phoneNumber: "51911111111", messageTemplate: "Hola, soy [cliente]." }),
  fallbackContact: { phoneNumber: "51000000000", messageTemplate: "Hola." },
  siteUrl: "https://ejemplo.pe",
};

describe("sendQuote", () => {
  it("usa la respuesta de la API cuando guarda la cotización", async () => {
    let received: unknown;
    const result = await sendQuote(input, {
      ...baseDeps,
      createQuote: async (body) => {
        received = body;
        return { code: "ABC234", quote: { lines: [], totalCents: 0, hasUnpricedLines: false }, message: "m", whatsappUrl: "https://wa.me/51?text=m" };
      },
    });
    assert.deepEqual(result, { whatsappUrl: "https://wa.me/51?text=m", code: "ABC234", saved: true });
    assert.deepEqual(received, {
      customerName: "Ana",
      phone: "999 111 222",
      note: "Para el colegio",
      lines: [{ kind: "product", productId: 1, variantId: 10, quantity: 12 }],
    });
  });

  it("arma el mensaje localmente si la API falla", async () => {
    const result = await sendQuote(input, baseDeps);
    assert.equal(result.saved, false);
    assert.equal(result.code, null);
    assert.ok(result.whatsappUrl.startsWith("https://wa.me/51911111111?text="));
    const message = decodeURIComponent(result.whatsappUrl.split("text=")[1] ?? "");
    assert.match(message, /Hola, soy Ana\./);
    assert.match(message, /Polo\* \(M\) × 12/);
    assert.match(message, /https:\/\/ejemplo\.pe\/catalogo\/p\/polo/);
    assert.match(message, /Precio aproximado, sujeto a confirmación/);
  });

  it("usa el contacto de respaldo si tampoco hay config", async () => {
    const result = await sendQuote(input, {
      ...baseDeps,
      fetchWhatsappConfig: async () => {
        throw new Error("sin red");
      },
    });
    assert.ok(result.whatsappUrl.startsWith("https://wa.me/51000000000?text="));
  });

  it("no oculta los rechazos de validación (400/422)", async () => {
    await assert.rejects(
      sendQuote(input, {
        ...baseDeps,
        createQuote: async () => {
          throw Object.assign(new Error("Opción no disponible"), { status: 400 });
        },
      }),
      /Opción no disponible/,
    );
  });
});
