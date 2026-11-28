import {
  MAX_CENTS,
  estimateQuote,
  formatBasisPoints,
  formatPEN,
  minSellerUnitCents,
  resolveServiceOptions,
  variantLabel,
  type LineInput,
  type LineKind,
  type OptionGroupForSelection,
  type PriceTier,
  type QuoteLineInput,
  type SelectedServiceOption,
} from '@fa/shared';
import { badRequest, unprocessable } from './http-error';

/** Línea ya validada y con precios (lista recalculada por la API + real cobrado). */
export interface PricedLineData {
  lineKind: LineKind;
  variantId: number | null;
  serviceId: number | null;
  description: string;
  variantLabel: string;
  options: SelectedServiceOption[] | null;
  note: string;
  quantity: number;
  listUnitPriceCents: number;
  unitPriceCents: number;
}

interface VariantRow {
  id: number;
  product_id: number;
  size: string;
  color: string;
  variant_active: number;
  product_name: string;
  product_active: number;
}

interface ItemRow {
  id: number;
  name: string;
  is_active: number;
}

interface TierRow {
  item_id: number;
  min_qty: number;
  unit_price_cents: number;
}

interface GroupRow {
  id: number;
  service_id: number;
  name: string;
  selection: 'single' | 'multiple';
  is_required: number;
}

interface OptionRow {
  id: number;
  group_id: number;
  label: string;
  surcharge_cents: number;
  is_active: number;
}

/** Ejecuta `sql` con un `IN ({IN})` expandido a los ids (vacío ⇒ sin consulta). */
async function selectIn<T>(db: D1Database, sql: string, ids: readonly number[]): Promise<T[]> {
  if (ids.length === 0) return [];
  const marks = ids.map(() => '?').join(', ');
  const { results } = await db.prepare(sql.replace('{IN}', marks)).bind(...ids).all<T>();
  return results;
}

const unique = (values: readonly number[]): number[] => [...new Set(values)];

const toTiers = (rows: readonly TierRow[], itemId: number): PriceTier[] =>
  rows.filter((r) => r.item_id === itemId).map((r) => ({ minQty: r.min_qty, unitPriceCents: r.unit_price_cents }));

interface Catalog {
  variants: Map<number, VariantRow>;
  services: Map<number, ItemRow>;
  productTiers: TierRow[];
  serviceTiers: TierRow[];
  groups: GroupRow[];
  options: OptionRow[];
}

/** Carga, en pocas consultas, lo que el catálogo necesita para valorar las líneas. */
async function loadCatalog(db: D1Database, lines: readonly LineInput[]): Promise<Catalog> {
  const variantIds = unique(lines.flatMap((l) => (l.kind === 'product' ? [l.variantId] : [])));
  const serviceIds = unique(lines.flatMap((l) => (l.kind === 'service' ? [l.serviceId] : [])));
  const variants = await selectIn<VariantRow>(
    db,
    `SELECT v.id, v.product_id, v.size, v.color, v.is_active AS variant_active,
            p.name AS product_name, p.is_active AS product_active
       FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id IN ({IN})`,
    variantIds,
  );
  const productIds = unique(variants.map((v) => v.product_id));
  const [productTiers, services, serviceTiers, groups, options] = await Promise.all([
    selectIn<TierRow>(db, 'SELECT product_id AS item_id, min_qty, unit_price_cents FROM price_tiers WHERE product_id IN ({IN})', productIds),
    selectIn<ItemRow>(db, 'SELECT id, name, is_active FROM services WHERE id IN ({IN})', serviceIds),
    selectIn<TierRow>(db, 'SELECT service_id AS item_id, min_qty, unit_price_cents FROM service_price_tiers WHERE service_id IN ({IN})', serviceIds),
    selectIn<GroupRow>(
      db,
      'SELECT id, service_id, name, selection, is_required FROM service_option_groups WHERE service_id IN ({IN}) ORDER BY display_order, id',
      serviceIds,
    ),
    selectIn<OptionRow>(
      db,
      `SELECT o.id, o.group_id, o.label, o.surcharge_cents, o.is_active FROM service_options o
        JOIN service_option_groups g ON g.id = o.group_id WHERE g.service_id IN ({IN}) ORDER BY o.display_order, o.id`,
      serviceIds,
    ),
  ]);
  return {
    variants: new Map(variants.map((v) => [v.id, v])),
    services: new Map(services.map((s) => [s.id, s])),
    productTiers,
    serviceTiers,
    groups,
    options,
  };
}

function groupsOfService(catalog: Catalog, serviceId: number): OptionGroupForSelection[] {
  return catalog.groups
    .filter((g) => g.service_id === serviceId)
    .map((g) => ({
      id: g.id,
      name: g.name,
      selection: g.selection,
      isRequired: g.is_required === 1,
      options: catalog.options
        .filter((o) => o.group_id === g.id)
        .map((o) => ({ id: o.id, label: o.label, surchargeCents: o.surcharge_cents, isActive: o.is_active === 1 })),
    }));
}

/** Línea del cotizador con las escalas del catálogo (la cantidad total por ítem la suma `estimateQuote`). */
function toQuoteLine(line: LineInput, catalog: Catalog): QuoteLineInput {
  if (line.kind === 'product') {
    const variant = catalog.variants.get(line.variantId);
    if (!variant || !variant.variant_active || !variant.product_active) {
      throw badRequest(`La variante ${line.variantId} no existe o está inactiva`);
    }
    return {
      kind: 'product',
      productId: variant.product_id,
      variantId: variant.id,
      variantLabel: variantLabel(variant),
      name: variant.product_name,
      quantity: line.quantity,
      tiers: toTiers(catalog.productTiers, variant.product_id),
    };
  }
  if (line.kind === 'service') {
    const service = catalog.services.get(line.serviceId);
    if (!service || !service.is_active) throw badRequest(`El servicio ${line.serviceId} no existe o está inactivo`);
    const selection = resolveServiceOptions(groupsOfService(catalog, service.id), line.optionIds);
    if (!selection.ok) throw badRequest(`${service.name}: ${selection.error}`);
    return {
      kind: 'service',
      serviceId: service.id,
      name: service.name,
      quantity: line.quantity,
      tiers: toTiers(catalog.serviceTiers, service.id),
      options: selection.options,
    };
  }
  throw new RangeError('las líneas libres no se cotizan');
}

export interface PriceLinesOptions {
  /**
   * Tope de regateo en puntos básicos (solo seller). `null`/ausente = sin tope (admin/owner).
   * Solo limita líneas CON precio de lista: las libres y los ítems sin escalas no tienen tope.
   */
  maxDiscountBp?: number | null;
}

/** 422 si el real queda por debajo del mínimo permitido para un seller. */
function assertAboveMinimum(name: string, listUnitCents: number, realUnitCents: number, maxDiscountBp: number): void {
  const minimum = minSellerUnitCents(listUnitCents, maxDiscountBp);
  if (realUnitCents < minimum) {
    throw unprocessable(`El precio mínimo para ${name} es ${formatPEN(minimum)} (tope de regateo ${formatBasisPoints(maxDiscountBp)}%)`);
  }
}

/** 422 si el total de la venta o pedido supera el tope sanitario por monto. */
export function assertTotalWithinLimit(totals: { totalCents: number; listTotalCents: number }): void {
  if (totals.totalCents > MAX_CENTS || totals.listTotalCents > MAX_CENTS) {
    throw unprocessable(`El total no puede superar ${formatPEN(MAX_CENTS)}`);
  }
}

/**
 * Valora las líneas de una venta o pedido. La lista sale SIEMPRE del catálogo
 * (`estimateQuote`, escala por cantidad total del ítem); el cliente solo manda
 * el precio real. Sin precio de lista (ítem sin escalas) el real es obligatorio
 * y la lista queda igual a él (sin regateo medible).
 */
export async function priceLines(
  db: D1Database,
  lines: readonly LineInput[],
  options: PriceLinesOptions = {},
): Promise<PricedLineData[]> {
  const maxDiscountBp = options.maxDiscountBp ?? null;
  const catalog = await loadCatalog(db, lines);
  const catalogLines = lines.filter((l) => l.kind !== 'custom');
  const quoteLines = catalogLines.map((l) => toQuoteLine(l, catalog));
  const estimated = estimateQuote(quoteLines).lines;

  let cursor = 0;
  return lines.map((line): PricedLineData => {
    if (line.kind === 'custom') {
      return {
        lineKind: 'custom',
        variantId: null,
        serviceId: null,
        description: line.description,
        variantLabel: '',
        options: null,
        note: line.note,
        quantity: line.quantity,
        listUnitPriceCents: line.unitPriceCents,
        unitPriceCents: line.unitPriceCents,
      };
    }
    const est = estimated[cursor++]!;
    const real = line.unitPriceCents ?? est.unitPriceCents;
    if (real === null) throw badRequest(`"${est.name}" no tiene precio de lista: indica el precio cobrado`);
    if (maxDiscountBp !== null && est.unitPriceCents !== null) {
      assertAboveMinimum(est.name, est.unitPriceCents, real, maxDiscountBp);
    }
    return {
      lineKind: line.kind,
      variantId: est.variantId,
      serviceId: est.serviceId,
      description: est.name,
      variantLabel: est.variantLabel,
      options: line.kind === 'service' ? est.options : null,
      note: line.note,
      quantity: line.quantity,
      listUnitPriceCents: est.unitPriceCents ?? real,
      unitPriceCents: real,
    };
  });
}
