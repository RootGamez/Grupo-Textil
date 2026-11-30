/** Líneas de venta/pedido con precio de lista según escalas y recargos. */
import { resolveTierPrice, variantLabel, type SelectedServiceOption } from '@fa/shared';
import type { ProductInfo, ServiceInfo, VariantInfo } from './catalog';
import { roundDown50, type Rng } from './util';

export interface Line {
  kind: 'product' | 'service' | 'custom';
  productId: number | null;
  variantId: number | null;
  serviceId: number | null;
  description: string;
  variantLabel: string;
  options: SelectedServiceOption[] | null;
  quantity: number;
  listUnit: number;
  unit: number;
}

export const lineTotal = (l: Line): number => l.unit * l.quantity;

/** Elige una variante favoreciendo las tallas M y L (las que más salen). */
function pickVariant(rng: Rng, variants: VariantInfo[]): VariantInfo {
  const popular = variants.filter((v) => v.size === 'M' || v.size === 'L');
  return popular.length > 0 && rng.chance(0.55) ? rng.pick(popular) : rng.pick(variants);
}

export function productLine(rng: Rng, product: ProductInfo, quantity: number): Line {
  const variant = pickVariant(rng, product.variants);
  const list = resolveTierPrice(product.tiers, quantity);
  if (list === null) throw new Error(`Sin escala para ${product.slug} x${quantity}`);
  return { kind: 'product', productId: product.id, variantId: variant.id, serviceId: null, description: product.name,
    variantLabel: variantLabel(variant), options: null, quantity, listUnit: list, unit: list };
}

export function pickServiceOptions(rng: Rng, service: ServiceInfo): SelectedServiceOption[] {
  const chosen: SelectedServiceOption[] = [];
  for (const g of service.groups) {
    if (!g.required && !rng.chance(0.35)) continue;
    const count = g.selection === 'multiple' && rng.chance(0.35) ? 2 : 1;
    const pool = [...g.options];
    for (let i = 0; i < count && pool.length > 0; i++) {
      const [opt] = pool.splice(Math.floor(rng.next() * pool.length), 1);
      chosen.push({ optionId: opt!.id, groupName: g.name, label: opt!.label, surchargeCents: opt!.cents });
    }
  }
  return chosen;
}

export function serviceLine(rng: Rng, service: ServiceInfo, quantity: number): Line {
  const base = resolveTierPrice(service.tiers, quantity);
  if (base === null) throw new Error(`Sin escala para ${service.slug} x${quantity}`);
  const options = pickServiceOptions(rng, service);
  const list = base + options.reduce((s, o) => s + o.surchargeCents, 0);
  return { kind: 'service', productId: null, variantId: null, serviceId: service.id, description: service.name,
    variantLabel: '', options, quantity, listUnit: list, unit: list };
}

const CUSTOM_LINES: Array<[string, number]> = [
  ['Arreglo de basta', 500], ['Cambio de cierre', 800], ['Diseño y digitalización de logo', 3000], ['Pegado de parche', 300],
];

export function customLine(rng: Rng): Line {
  const [description, cents] = rng.pick(CUSTOM_LINES);
  return { kind: 'custom', productId: null, variantId: null, serviceId: null, description, variantLabel: '',
    options: null, quantity: 1, listUnit: cents, unit: cents };
}

/** Regateo: baja el precio real entre 3 % y 15 % (nunca más del 20 % que permite el POS). */
export function haggle(rng: Rng, line: Line): Line {
  if (line.kind === 'custom') return line;
  const pct = rng.int(3, 15) / 100;
  return { ...line, unit: Math.max(50, roundDown50(line.listUnit * (1 - pct))) };
}

/** Columnas comunes de sale_items / order_items. */
export function lineRow(l: Line): Record<string, unknown> {
  return { line_kind: l.kind, variant_id: l.variantId, service_id: l.serviceId, description: l.description,
    variant_label: l.variantLabel, options_json: l.options ? JSON.stringify(l.options) : null, quantity: l.quantity,
    list_unit_price_cents: l.listUnit, unit_price_cents: l.unit, line_total_cents: lineTotal(l) };
}
