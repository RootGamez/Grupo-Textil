/**
 * Nota de venta (comprobante INTERNO, no SUNAT). Cada puesto tiene su serie
 * de 4 caracteres ('NV01') y su correlativo; el número impreso es
 * 'NV01-00000123', idéntico al CHECK de `sales.receipt_number`.
 */
export const RECEIPT_TITLE = 'NOTA DE VENTA';
export const RECEIPT_LEGEND = 'Documento interno. No válido como comprobante tributario.';

const RECEIPT_SEQ_DIGITS = 8;
export const RECEIPT_SERIES_REGEX = /^[A-Z0-9]{4}$/;
const RECEIPT_NUMBER_REGEX = /^([A-Z0-9]{4})-(\d{8,})$/;

export function isValidReceiptSeries(series: string): boolean {
  return RECEIPT_SERIES_REGEX.test(series);
}

export function formatReceiptNumber(series: string, seq: number): string {
  if (!isValidReceiptSeries(series)) throw new RangeError(`serie inválida: ${series}`);
  if (!Number.isSafeInteger(seq) || seq < 1) throw new RangeError(`correlativo inválido: ${seq}`);
  return `${series}-${String(seq).padStart(RECEIPT_SEQ_DIGITS, '0')}`;
}

export function parseReceiptNumber(text: string): { series: string; seq: number } | null {
  const match = RECEIPT_NUMBER_REGEX.exec(text);
  if (!match) return null;
  const seq = Number(match[2]);
  return seq >= 1 ? { series: match[1]!, seq } : null;
}
