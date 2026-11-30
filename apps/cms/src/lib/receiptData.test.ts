import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PaymentMethod, SaleDetail, SaleItem } from '@fa/shared';
import { buildReceiptData, formatLimaDateTime, receiptShareText, receiptWhatsappUrl } from './receiptData';

const item = (over: Partial<SaleItem>): SaleItem => ({
  id: 1,
  saleId: 1,
  lineKind: 'product',
  variantId: 1,
  serviceId: null,
  description: 'Polo básico',
  variantLabel: 'M / Blanco',
  options: null,
  note: '',
  quantity: 2,
  listUnitPriceCents: 2500,
  unitPriceCents: 2300,
  lineTotalCents: 4600,
  ...over,
});

const SALE: SaleDetail = {
  id: 1,
  locationId: 1,
  sessionId: 1,
  receiptNumber: 'NV01-00000123',
  createdAt: '2026-11-29 01:35:00',
  createdBy: 1,
  createdByName: 'Ana',
  customerId: null,
  customerName: 'Rosa',
  customerDocument: '',
  listTotalCents: 5000,
  totalCents: 4600,
  paymentMethod: 'yape',
  cashReceivedCents: null,
  note: '',
  clientUuid: 'x',
  voidedAt: null,
  voidedBy: null,
  voidReason: null,
  items: [item({}), item({ id: 2, description: 'Bordado', variantLabel: '', lineKind: 'custom', quantity: 1, listUnitPriceCents: 500, unitPriceCents: 500, lineTotalCents: 500 })],
  location: { id: 1, name: 'Pisco Comercial', receiptSeries: 'NV01' },
  sellerName: 'Ana',
  discountCents: 400,
  changeCents: null,
};

const METHODS: PaymentMethod[] = [{ key: 'yape', label: 'Yape', isCash: false, displayOrder: 2, isActive: true }];

describe('receiptData', () => {
  it('convierte UTC de D1 a hora de Lima', () => {
    assert.equal(formatLimaDateTime('2026-11-29 01:35:00'), '28/11/2026 20:35');
    assert.equal(formatLimaDateTime('basura'), 'basura');
  });

  it('usa el título y la leyenda oficiales, nunca "boleta"', () => {
    const data = buildReceiptData(SALE, METHODS);
    assert.equal(data.title, 'NOTA DE VENTA');
    assert.match(data.legend, /No válido como comprobante tributario/);
    assert.doesNotMatch(JSON.stringify(data).toLowerCase(), /boleta/);
  });

  it('muestra lista vs real solo en líneas con regateo', () => {
    const data = buildReceiptData(SALE, METHODS);
    assert.equal(data.lines[0]!.listUnitCents, 2500);
    assert.equal(data.lines[1]!.listUnitCents, null);
    assert.equal(data.paymentLabel, 'Yape');
  });

  it('el texto de WhatsApp incluye total, descuento y leyenda', () => {
    const text = receiptShareText(buildReceiptData(SALE, METHODS));
    assert.match(text, /NV01-00000123/);
    assert.match(text, /TOTAL/);
    assert.match(text, /Descuento/);
    assert.match(text, /Documento interno/);
  });

  it('arma el link a WhatsApp con o sin teléfono del cliente', () => {
    const data = buildReceiptData(SALE, METHODS);
    assert.match(receiptWhatsappUrl(data, '987 654 321'), /^https:\/\/wa\.me\/51987654321\?text=/);
    assert.match(receiptWhatsappUrl(data), /^https:\/\/wa\.me\/\?text=/);
  });
});
