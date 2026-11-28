import { describe, expect, it } from 'vitest';
import { formatPEN } from './money';
import { estimateQuote } from './pricing';
import {
  QUOTE_CODE_REGEX,
  QUOTE_DISCLAIMER,
  buildQuoteMessage,
  buildWhatsappUrl,
  generateQuoteCode,
  productPath,
  productUrl,
  servicePath,
} from './whatsapp';
import type { PriceTier } from './types';

const POLO: PriceTier[] = [
  { minQty: 1, unitPriceCents: 2500 },
  { minQty: 12, unitPriceCents: 2000 },
];
const CONFIG = { messageTemplate: '¡Hola F&A Grupo Textil! Quiero cotizar lo siguiente:' };
const SITE = 'https://fa.example.pages.dev';

function sampleQuote() {
  return estimateQuote([
    { kind: 'product', productId: 1, name: 'Polo cuello redondo', variantLabel: 'M / Blanco', slug: 'polo-cuello-redondo', quantity: 12, tiers: POLO },
    {
      kind: 'service',
      serviceId: 2,
      name: 'Bordado computarizado',
      slug: 'bordado-computarizado',
      quantity: 12,
      tiers: [{ minQty: 1, unitPriceCents: 800 }],
      options: [
        { optionId: 1, groupName: 'Tamaño', label: 'Mediano', surchargeCents: 300 },
        { optionId: 2, groupName: 'Ubicación', label: 'Pecho', surchargeCents: 0 },
        { optionId: 3, groupName: 'Ubicación', label: 'Espalda', surchargeCents: 200 },
      ],
    },
  ]);
}

describe('rutas de producto/servicio', () => {
  it('productPath usa /catalogo/p/{slug} (la ruta con vista previa OG)', () => {
    expect(productPath('polo-cuello-redondo')).toBe('/catalogo/p/polo-cuello-redondo');
    expect(servicePath('bordado')).toBe('/catalogo/s/bordado');
  });

  it('productUrl tolera la barra final del sitio', () => {
    expect(productUrl(`${SITE}/`, 'polo')).toBe(`${SITE}/catalogo/p/polo`);
    expect(productUrl(SITE, 'polo')).toBe(`${SITE}/catalogo/p/polo`);
  });

  it('codifica slugs raros en vez de romper la URL', () => {
    expect(productPath('a b')).toBe('/catalogo/p/a%20b');
  });
});

describe('buildQuoteMessage', () => {
  it('lista cada línea con cantidad, precio unitario y subtotal, más el total y la leyenda', () => {
    const message = buildQuoteMessage({ quote: sampleQuote(), customerName: 'Ana Pérez', code: 'K7P2QX' }, CONFIG, {
      siteUrl: SITE,
    });
    const lines = message.split('\n');
    expect(lines[0]).toBe(CONFIG.messageTemplate);
    expect(message).toContain('*Nombre:* Ana Pérez');
    expect(message).toContain('*Código:* K7P2QX');
    expect(message).toContain(
      `1. *Polo cuello redondo* (M / Blanco) × 12 — ${formatPEN(2000)} c/u = ${formatPEN(24_000)}`,
    );
    expect(message).toContain(`   ${SITE}/catalogo/p/polo-cuello-redondo`);
    expect(message).toContain('2. *Bordado computarizado* × 12');
    expect(message).toContain('   Tamaño: Mediano · Ubicación: Pecho, Espalda');
    expect(message).toContain(`${formatPEN(1300)} c/u = ${formatPEN(15_600)}`);
    expect(message).toContain(`*Total aproximado: ${formatPEN(39_600)}*`);
    expect(lines.at(-1)).toBe(`_${QUOTE_DISCLAIMER}._`);
  });

  it('reemplaza [cliente] y [codigo] de la plantilla y omite los vacíos', () => {
    const template = { messageTemplate: 'Hola, soy [cliente]. Cotización [codigo]:' };
    expect(buildQuoteMessage({ quote: sampleQuote(), customerName: 'Ana', code: 'ABC234' }, template).split('\n')[0]).toBe(
      'Hola, soy Ana. Cotización ABC234:',
    );
    expect(buildQuoteMessage({ quote: sampleQuote() }, template).split('\n')[0]).toBe('Hola, soy. Cotización:');
  });

  it('sin siteUrl no agrega links', () => {
    expect(buildQuoteMessage({ quote: sampleQuote() }, CONFIG)).not.toContain('/catalogo/p/');
  });

  it('las líneas sin precio dicen "precio a confirmar" y el total lo aclara', () => {
    const quote = estimateQuote([
      { kind: 'product', productId: 1, name: 'Polo', quantity: 1, tiers: POLO },
      { kind: 'service', serviceId: 9, name: 'Uniforme a medida', quantity: 10, tiers: [] },
    ]);
    const message = buildQuoteMessage({ quote }, CONFIG);
    expect(message).toContain('2. *Uniforme a medida* × 10 — precio a confirmar');
    expect(message).toContain(`*Total aproximado: ${formatPEN(2500)}* (sin las líneas por confirmar)`);
  });

  it('si ninguna línea tiene precio, el total queda por confirmar', () => {
    const quote = estimateQuote([{ kind: 'service', serviceId: 9, name: 'Uniforme', quantity: 3, tiers: [] }]);
    expect(buildQuoteMessage({ quote }, CONFIG)).toContain('*Total: por confirmar*');
  });

  it('incluye la nota del cliente saneada a una sola línea', () => {
    const message = buildQuoteMessage({ quote: sampleQuote(), note: 'Logo en pecho\nentrega el viernes' }, CONFIG);
    expect(message).toContain('*Nota:* Logo en pecho entrega el viernes');
  });
});

describe('buildWhatsappUrl', () => {
  it('limpia el número y codifica el mensaje', () => {
    expect(buildWhatsappUrl('+51 900-000-000', 'Hola & chau')).toBe('https://wa.me/51900000000?text=Hola%20%26%20chau');
  });

  it('rechaza números sin dígitos', () => {
    expect(() => buildWhatsappUrl('abc', 'x')).toThrow(RangeError);
  });
});

describe('generateQuoteCode', () => {
  it('genera códigos de 6 caracteres sin ambiguos (0/O, 1/I/L)', () => {
    const codes = Array.from({ length: 200 }, () => generateQuoteCode());
    for (const code of codes) expect(code).toMatch(QUOTE_CODE_REGEX);
    expect(new Set(codes).size).toBeGreaterThan(190);
  });
});
