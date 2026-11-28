/**
 * Lógica pura de "Mi cotización" (sin React ni DOM, testeable con node:test).
 * Todas las funciones devuelven listas nuevas: nada se muta.
 *
 * La escala de precio se decide por la cantidad TOTAL de cada producto o
 * servicio sumando sus variantes (DOMAIN §4); eso lo resuelve `estimateQuote`
 * de @fa/shared a partir de `toQuoteLineInputs`.
 */
import {
  MAX_LINE_QUANTITY,
  QUOTE_LINES_MAX,
  type CreateQuoteInput,
  type PriceTier,
  type QuoteLineInput,
  type SelectedServiceOption,
} from "@fa/shared";

export { MAX_LINE_QUANTITY, QUOTE_LINES_MAX };

interface QuoteItemBase {
  /** Identidad de la línea: misma clave = se suma la cantidad. */
  key: string;
  slug: string;
  name: string;
  quantity: number;
  /** Escalas vistas al agregar (aproximado; la API recalcula al enviar). */
  tiers: PriceTier[];
}

export interface ProductQuoteItem extends QuoteItemBase {
  kind: "product";
  productId: number;
  variantId: number;
  variantLabel: string;
}

export interface ServiceQuoteItem extends QuoteItemBase {
  kind: "service";
  serviceId: number;
  optionIds: number[];
  options: SelectedServiceOption[];
}

export type QuoteItem = ProductQuoteItem | ServiceQuoteItem;

export const productItemKey = (variantId: number): string => `p:${variantId}`;

export const serviceItemKey = (serviceId: number, optionIds: readonly number[]): string =>
  `s:${serviceId}:${[...optionIds].sort((a, b) => a - b).join(",")}`;

export const clampQuantity = (quantity: number): number =>
  Number.isFinite(quantity) ? Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.floor(quantity))) : 1;

/** Agrega la línea; si ya existe la misma clave suma cantidades. Respeta el máximo de líneas. */
export function addItem(items: readonly QuoteItem[], item: QuoteItem): QuoteItem[] {
  const existing = items.find((current) => current.key === item.key);
  if (existing) {
    return items.map((current) =>
      current.key === item.key
        ? { ...item, quantity: clampQuantity(current.quantity + item.quantity) }
        : current,
    );
  }
  if (items.length >= QUOTE_LINES_MAX) return [...items];
  return [...items, { ...item, quantity: clampQuantity(item.quantity) }];
}

export function setItemQuantity(items: readonly QuoteItem[], key: string, quantity: number): QuoteItem[] {
  return items.map((item) => (item.key === key ? { ...item, quantity: clampQuantity(quantity) } : item));
}

export function removeItem(items: readonly QuoteItem[], key: string): QuoteItem[] {
  return items.filter((item) => item.key !== key);
}

export const totalUnits = (items: readonly QuoteItem[]): number =>
  items.reduce((sum, item) => sum + item.quantity, 0);

/** Entrada de `estimateQuote`. */
export function toQuoteLineInputs(items: readonly QuoteItem[]): QuoteLineInput[] {
  return items.map((item): QuoteLineInput =>
    item.kind === "product"
      ? {
          kind: "product",
          productId: item.productId,
          variantId: item.variantId,
          variantLabel: item.variantLabel,
          name: item.name,
          slug: item.slug,
          quantity: item.quantity,
          tiers: item.tiers,
        }
      : {
          kind: "service",
          serviceId: item.serviceId,
          name: item.name,
          slug: item.slug,
          quantity: item.quantity,
          tiers: item.tiers,
          options: item.options,
        },
  );
}

/** Líneas del POST /public/quotes: solo ids y cantidades (el precio lo calcula la API). */
export function toApiLines(items: readonly QuoteItem[]): CreateQuoteInput["lines"] {
  return items.map((item) =>
    item.kind === "product"
      ? { kind: "product" as const, productId: item.productId, variantId: item.variantId, quantity: item.quantity }
      : { kind: "service" as const, serviceId: item.serviceId, optionIds: item.optionIds, quantity: item.quantity },
  );
}

// ── Persistencia (localStorage) ─────────────────────────────────────────────

export const STORAGE_KEY = "fa-quote-v1";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPositiveInt = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;

function parseTiers(value: unknown): PriceTier[] | null {
  if (!Array.isArray(value)) return null;
  const tiers: PriceTier[] = [];
  for (const raw of value) {
    if (!isRecord(raw) || !isPositiveInt(raw.minQty) || !isPositiveInt(raw.unitPriceCents)) return null;
    tiers.push({ minQty: raw.minQty, unitPriceCents: raw.unitPriceCents });
  }
  return tiers;
}

function parseOptions(value: unknown): SelectedServiceOption[] | null {
  if (!Array.isArray(value)) return null;
  const options: SelectedServiceOption[] = [];
  for (const raw of value) {
    if (
      !isRecord(raw) ||
      !isPositiveInt(raw.optionId) ||
      typeof raw.groupName !== "string" ||
      typeof raw.label !== "string" ||
      !Number.isInteger(raw.surchargeCents) ||
      (raw.surchargeCents as number) < 0
    ) {
      return null;
    }
    options.push({
      optionId: raw.optionId,
      groupName: raw.groupName,
      label: raw.label,
      surchargeCents: raw.surchargeCents as number,
    });
  }
  return options;
}

function parseItem(raw: unknown): QuoteItem | null {
  if (!isRecord(raw)) return null;
  const tiers = parseTiers(raw.tiers);
  if (!tiers || typeof raw.slug !== "string" || typeof raw.name !== "string" || !isPositiveInt(raw.quantity)) {
    return null;
  }
  const base = { slug: raw.slug, name: raw.name, quantity: clampQuantity(raw.quantity), tiers };

  if (raw.kind === "product" && isPositiveInt(raw.productId) && isPositiveInt(raw.variantId)) {
    return {
      ...base,
      kind: "product",
      key: productItemKey(raw.variantId),
      productId: raw.productId,
      variantId: raw.variantId,
      variantLabel: typeof raw.variantLabel === "string" ? raw.variantLabel : "",
    };
  }
  if (raw.kind === "service" && isPositiveInt(raw.serviceId) && Array.isArray(raw.optionIds)) {
    const options = parseOptions(raw.options);
    const optionIds = raw.optionIds.filter(isPositiveInt);
    if (!options || optionIds.length !== raw.optionIds.length) return null;
    return {
      ...base,
      kind: "service",
      key: serviceItemKey(raw.serviceId, optionIds),
      serviceId: raw.serviceId,
      optionIds,
      options,
    };
  }
  return null;
}

/** Lee lo guardado descartando cualquier línea corrupta; nunca lanza. */
export function parseStoredItems(json: string | null): QuoteItem[] {
  if (!json) return [];
  try {
    const data: unknown = JSON.parse(json);
    if (!Array.isArray(data)) return [];
    return data
      .map(parseItem)
      .filter((item): item is QuoteItem => item !== null)
      .slice(0, QUOTE_LINES_MAX);
  } catch {
    return [];
  }
}

export const serializeItems = (items: readonly QuoteItem[]): string => JSON.stringify(items);

// ── Cantidad ya cotizada (detalle de producto / servicio) ───────────────────

/** Cantidad ya presente en la cotización del mismo producto/servicio (todas sus variantes). */
export function quantityInQuote(items: readonly QuoteItem[], target: { productId: number } | { serviceId: number }): number {
  return items.reduce((sum, item) => {
    if ("productId" in target) return item.kind === "product" && item.productId === target.productId ? sum + item.quantity : sum;
    return item.kind === "service" && item.serviceId === target.serviceId ? sum + item.quantity : sum;
  }, 0);
}
