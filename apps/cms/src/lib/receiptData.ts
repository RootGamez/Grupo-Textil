/**
 * Datos de la NOTA DE VENTA (documento interno, nunca "boleta"). Puro:
 * convierte un `SaleDetail` de la API en lo que dibuja el recibo y en el
 * texto para WhatsApp. Cada línea muestra lista vs real solo si hubo regateo.
 */
import {
  BRAND,
  RECEIPT_LEGEND,
  RECEIPT_TITLE,
  buildWhatsappUrl,
  formatPEN,
  type PaymentMethod,
  type SaleDetail,
  type SaleItem,
} from '@fa/shared';

export interface ReceiptLine {
  description: string;
  detail: string;
  quantity: number;
  unitCents: number;
  /** Solo si el precio real difiere de la lista. */
  listUnitCents: number | null;
  totalCents: number;
}

export interface ReceiptData {
  title: string;
  legend: string;
  businessName: string;
  ruc: string;
  address: string;
  phone: string;
  stallName: string;
  sellerName: string;
  receiptNumber: string;
  dateText: string;
  customerName: string;
  customerDocument: string;
  lines: ReceiptLine[];
  listTotalCents: number;
  discountCents: number;
  totalCents: number;
  paymentLabel: string;
  cashReceivedCents: number | null;
  changeCents: number | null;
  note: string;
  isVoided: boolean;
  voidReason: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000;

/** "2026-11-28 19:35:10" (UTC de D1) → "28/11/2026 14:35" (hora de Lima). */
export function formatLimaDateTime(sqliteUtc: string): string {
  const instant = new Date(`${sqliteUtc.replace(' ', 'T')}Z`);
  if (Number.isNaN(instant.getTime())) return sqliteUtc;
  const lima = new Date(instant.getTime() + LIMA_OFFSET_MS);
  return `${pad(lima.getUTCDate())}/${pad(lima.getUTCMonth() + 1)}/${lima.getUTCFullYear()} ${pad(lima.getUTCHours())}:${pad(lima.getUTCMinutes())}`;
}

function itemDetail(item: SaleItem): string {
  const parts: string[] = [];
  if (item.variantLabel) parts.push(item.variantLabel);
  for (const option of item.options ?? []) parts.push(option.label);
  if (item.note) parts.push(item.note);
  return parts.join(' · ');
}

function toReceiptLine(item: SaleItem): ReceiptLine {
  const discounted = item.lineKind !== 'custom' && item.listUnitPriceCents !== item.unitPriceCents;
  return {
    description: item.description,
    detail: itemDetail(item),
    quantity: item.quantity,
    unitCents: item.unitPriceCents,
    listUnitCents: discounted ? item.listUnitPriceCents : null,
    totalCents: item.lineTotalCents,
  };
}

export function paymentLabel(key: string, methods: readonly PaymentMethod[]): string {
  return methods.find((method) => method.key === key)?.label ?? key;
}

export function buildReceiptData(sale: SaleDetail, methods: readonly PaymentMethod[]): ReceiptData {
  return {
    title: RECEIPT_TITLE,
    legend: RECEIPT_LEGEND,
    businessName: BRAND.legal.businessName,
    ruc: BRAND.legal.ruc,
    address: `${BRAND.address.street}, ${BRAND.address.locality}`,
    phone: BRAND.phone,
    stallName: sale.location.name,
    sellerName: sale.sellerName ?? '',
    receiptNumber: sale.receiptNumber,
    dateText: formatLimaDateTime(sale.createdAt),
    customerName: sale.customerName,
    customerDocument: sale.customerDocument,
    lines: sale.items.map(toReceiptLine),
    listTotalCents: sale.listTotalCents,
    discountCents: sale.discountCents,
    totalCents: sale.totalCents,
    paymentLabel: paymentLabel(sale.paymentMethod, methods),
    cashReceivedCents: sale.cashReceivedCents,
    changeCents: sale.changeCents,
    note: sale.note,
    isVoided: sale.voidedAt !== null,
    voidReason: sale.voidReason ?? '',
  };
}

function textLine(line: ReceiptLine): string {
  const price = line.listUnitCents !== null ? `${formatPEN(line.unitCents)} (lista ${formatPEN(line.listUnitCents)})` : formatPEN(line.unitCents);
  const detail = line.detail ? ` (${line.detail})` : '';
  return `• ${line.quantity} × ${line.description}${detail} — ${price} = ${formatPEN(line.totalCents)}`;
}

/** Texto plano para compartir por WhatsApp (formato *negrita* de WhatsApp). */
export function receiptShareText(data: ReceiptData): string {
  const rows = [`*${data.businessName}*`, `*${data.title}* ${data.receiptNumber}`, `${data.stallName} · ${data.dateText}`];
  if (data.customerName) rows.push(`Cliente: ${data.customerName}`);
  rows.push('', ...data.lines.map(textLine), '');
  if (data.discountCents > 0) rows.push(`Descuento: -${formatPEN(data.discountCents)}`);
  rows.push(`*TOTAL: ${formatPEN(data.totalCents)}* (${data.paymentLabel})`, '', `_${data.legend}_`, '¡Gracias por tu compra!');
  return rows.join('\n');
}

/** Link de WhatsApp: al número del cliente si lo hay; si no, abre el selector de contactos. */
export function receiptWhatsappUrl(data: ReceiptData, customerPhone?: string): string {
  const text = receiptShareText(data);
  const digits = (customerPhone ?? '').replace(/\D/g, '');
  if (digits.length >= 9) return buildWhatsappUrl(digits.length === 9 ? `51${digits}` : digits, text);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
