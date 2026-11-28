/**
 * Cotización web → WhatsApp. El cliente arma su cotización en la web, la API
 * la recalcula y guarda (`quotes`), y la web abre wa.me con este mensaje. Los
 * links de producto apuntan a /catalogo/p/{slug}, la ruta que el worker de la
 * web sirve con Open Graph (imagen, nombre, precio) para la vista previa.
 */
import { formatPEN } from './money';
import type { EstimatedQuote, EstimatedQuoteLine } from './pricing';
import type { WhatsappConfig } from './types';

export const QUOTE_DISCLAIMER = 'Precio aproximado, sujeto a confirmación';

export function productPath(slug: string): string {
  return `/catalogo/p/${encodeURIComponent(slug)}`;
}

export function servicePath(slug: string): string {
  return `/catalogo/s/${encodeURIComponent(slug)}`;
}

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

export function productUrl(siteUrl: string, slug: string): string {
  return `${trimSlash(siteUrl)}${productPath(slug)}`;
}

export function serviceUrl(siteUrl: string, slug: string): string {
  return `${trimSlash(siteUrl)}${servicePath(slug)}`;
}

export interface QuoteMessage {
  quote: EstimatedQuote;
  customerName?: string;
  /** Código guardado en `quotes.code` (lo genera la API). */
  code?: string;
  note?: string;
}

export interface QuoteMessageOptions {
  /** URL pública del sitio; sin ella no se agregan links. */
  siteUrl?: string;
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

function fillTemplate(template: string, customerName: string, code: string): string {
  return template
    .replaceAll('[cliente]', customerName)
    .replaceAll('[codigo]', code)
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,:;!?])/g, '$1')
    .trim();
}

function optionsSummary(line: EstimatedQuoteLine): string {
  const byGroup = new Map<string, string[]>();
  for (const option of line.options) {
    byGroup.set(option.groupName, [...(byGroup.get(option.groupName) ?? []), option.label]);
  }
  return [...byGroup].map(([group, labels]) => `${group}: ${labels.join(', ')}`).join(' · ');
}

function lineLink(line: EstimatedQuoteLine, siteUrl: string | undefined): string | null {
  if (!siteUrl || !line.slug) return null;
  return line.kind === 'product' ? productUrl(siteUrl, line.slug) : serviceUrl(siteUrl, line.slug);
}

function formatLine(line: EstimatedQuoteLine, index: number, siteUrl: string | undefined): string[] {
  const variant = line.variantLabel ? ` (${line.variantLabel})` : '';
  const price =
    line.unitPriceCents === null || line.lineTotalCents === null
      ? 'precio a confirmar'
      : `${formatPEN(line.unitPriceCents)} c/u = ${formatPEN(line.lineTotalCents)}`;
  const rows = [`${index + 1}. *${line.name}*${variant} × ${line.quantity} — ${price}`];
  const options = optionsSummary(line);
  if (options) rows.push(`   ${options}`);
  const link = lineLink(line, siteUrl);
  if (link) rows.push(`   ${link}`);
  return rows;
}

function totalLine(quote: EstimatedQuote): string {
  const priced = quote.lines.some((line) => line.unitPriceCents !== null);
  if (!priced) return '*Total: por confirmar*';
  const total = `*Total aproximado: ${formatPEN(quote.totalCents)}*`;
  return quote.hasUnpricedLines ? `${total} (sin las líneas por confirmar)` : total;
}

/** Mensaje completo de la cotización (negritas `*` y cursivas `_` de WhatsApp). */
export function buildQuoteMessage(
  message: QuoteMessage,
  config: Pick<WhatsappConfig, 'messageTemplate'>,
  options: QuoteMessageOptions = {},
): string {
  const customerName = oneLine(message.customerName ?? '');
  const code = oneLine(message.code ?? '');
  const note = oneLine(message.note ?? '');
  const rows = [fillTemplate(config.messageTemplate, customerName, code)];
  if (customerName) rows.push(`*Nombre:* ${customerName}`);
  if (code) rows.push(`*Código:* ${code}`);
  rows.push('');
  message.quote.lines.forEach((line, index) => rows.push(...formatLine(line, index, options.siteUrl)));
  rows.push('');
  if (note) rows.push(`*Nota:* ${note}`);
  rows.push(totalLine(message.quote), `_${QUOTE_DISCLAIMER}._`);
  return rows.join('\n');
}

/** Link wa.me con el mensaje codificado. */
export function buildWhatsappUrl(phoneNumber: string, message: string): string {
  const digits = phoneNumber.replace(/\D/g, '');
  if (digits === '') throw new RangeError('número de WhatsApp inválido');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Alfabeto sin ambiguos (0/O, 1/I/L): el cliente lo dicta por teléfono. */
const QUOTE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const QUOTE_CODE_LENGTH = 6;
export const QUOTE_CODE_REGEX = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

/** Código corto de cotización (UNIQUE en DB; ante choque, la API reintenta). */
export function generateQuoteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(QUOTE_CODE_LENGTH));
  return Array.from(bytes, (byte) => QUOTE_CODE_ALPHABET[byte % QUOTE_CODE_ALPHABET.length]).join('');
}
