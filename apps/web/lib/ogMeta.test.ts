import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml, injectHeadMeta, renderHeadMeta, shareDescription, shareImageUrl, type ShareItem } from "./ogMeta.ts";

const item: ShareItem = {
  slug: "polo-jersey",
  name: 'Polo "Pro" <b>&',
  description: "Algodón peinado.\n\nIdeal para uniformes.",
  showPriceOnWeb: true,
  tiers: [
    { minQty: 12, unitPriceCents: 2000 },
    { minQty: 1, unitPriceCents: 2500 },
  ],
  media: [
    { id: 2, type: "image", r2Key: "products/1/segunda foto.jpg", displayOrder: 2, createdAt: "" },
    { id: 1, type: "image", r2Key: "products/1/portada.jpg", displayOrder: 1, createdAt: "" },
  ],
};

const SHELL = `<!DOCTYPE html><html><head><title>Producto | F&amp;A</title><meta name="description" content="x"/><meta property="og:title" content="viejo"/><meta name="twitter:card" content="summary"/><link rel="canonical" href="/x"/></head><body></body></html>`;

describe("ogMeta", () => {
  it("escapa HTML", () => {
    assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });

  it("la descripción muestra el precio por menor cuando la web lo muestra", () => {
    assert.match(shareDescription(item), /^Desde S\/\s25\.00 · Algodón peinado\. Ideal para uniformes\. · F&A Grupo Textil$/);
  });

  it("sin precio público no hay 'Desde'", () => {
    assert.equal(shareDescription({ ...item, showPriceOnWeb: false, tiers: [], description: "" }), "F&A Grupo Textil");
  });

  it("la imagen es la portada, transformada y con la clave codificada", () => {
    const url = shareImageUrl(item, "https://web.pe", "https://api.pe");
    assert.equal(url, "https://web.pe/cdn-cgi/image/width=800,quality=75,fit=scale-down,format=jpeg/https://api.pe/api/media/products/1/portada.jpg");
  });

  it("sin foto usa la imagen OG del sitio (URL absoluta) y card grande", () => {
    const bare = { ...item, media: [] };
    assert.equal(shareImageUrl(bare, "https://web.pe", "https://api.pe"), "https://web.pe/og/og-web.jpg");
    const head = renderHeadMeta("product", bare, "https://web.pe", "https://api.pe");
    assert.ok(head.includes('<meta property="og:image" content="https://web.pe/og/og-web.jpg">'));
    assert.ok(head.includes('content="summary_large_image"'));
  });

  it("el bloque de head escapa el nombre y no deja HTML inyectable", () => {
    const head = renderHeadMeta("product", item, "https://web.pe", "https://api.pe");
    assert.ok(head.includes('content="Polo &quot;Pro&quot; &lt;b&gt;&amp;"'));
    assert.ok(!head.includes("<b>"));
    assert.ok(head.includes('<meta property="og:url" content="https://web.pe/catalogo/p/polo-jersey/">'));
    assert.ok(head.includes('<meta property="og:image" '));
  });

  it("inyecta reemplazando las etiquetas del molde y respeta símbolos especiales", () => {
    const head = renderHeadMeta("service", { ...item, name: "Bordado $& especial" }, "https://web.pe", "https://api.pe");
    const html = injectHeadMeta(SHELL, head);
    assert.ok(!html.includes("viejo"));
    assert.ok(!html.includes('href="/x"'));
    assert.equal(html.match(/<title>/g)?.length, 1);
    assert.ok(html.includes("Bordado $&amp; especial"));
    assert.ok(html.includes("https://web.pe/catalogo/s/polo-jersey/"));
    assert.ok(html.indexOf("og:title") < html.indexOf("</head>"));
  });
});
