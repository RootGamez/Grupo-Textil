import { describe, expect, it } from 'vitest';
import { RECEIPT_LEGEND, formatReceiptNumber, isValidReceiptSeries, parseReceiptNumber } from './receipt';

describe('formatReceiptNumber', () => {
  it('serie + guion + correlativo de 8 dígitos (mismo formato que el CHECK SQL)', () => {
    expect(formatReceiptNumber('NV01', 1)).toBe('NV01-00000001');
    expect(formatReceiptNumber('NV03', 123)).toBe('NV03-00000123');
  });

  it('no trunca correlativos de más de 8 dígitos', () => {
    expect(formatReceiptNumber('NV01', 123_456_789)).toBe('NV01-123456789');
  });

  it('rechaza series inválidas', () => {
    expect(() => formatReceiptNumber('nv01', 1)).toThrow(RangeError);
    expect(() => formatReceiptNumber('NV1', 1)).toThrow(RangeError);
    expect(() => formatReceiptNumber('NV-1', 1)).toThrow(RangeError);
  });

  it('rechaza correlativos no positivos o no enteros', () => {
    expect(() => formatReceiptNumber('NV01', 0)).toThrow(RangeError);
    expect(() => formatReceiptNumber('NV01', 1.5)).toThrow(RangeError);
  });
});

describe('parseReceiptNumber / isValidReceiptSeries', () => {
  it('hace el camino inverso', () => {
    expect(parseReceiptNumber('NV02-00000077')).toEqual({ series: 'NV02', seq: 77 });
  });

  it('devuelve null en textos que no son nota de venta', () => {
    expect(parseReceiptNumber('NV02-77')).toBeNull();
    expect(parseReceiptNumber('PED-000001')).toBeNull();
    expect(parseReceiptNumber('')).toBeNull();
    expect(parseReceiptNumber('NV02-00000000')).toBeNull();
  });

  it('valida series de 4 caracteres A-Z0-9', () => {
    expect(isValidReceiptSeries('NV01')).toBe(true);
    expect(isValidReceiptSeries('NV0')).toBe(false);
  });

  it('la leyenda aclara que no es comprobante tributario', () => {
    expect(RECEIPT_LEGEND).toMatch(/No válido como comprobante tributario/);
  });
});
