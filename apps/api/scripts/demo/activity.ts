/** Actividad de la web: cotizaciones por WhatsApp y eventos de vista/clic. */
import { estimateQuote, type QuoteLineInput } from '@fa/shared';
import type { IdGen } from './catalog';
import { pickServiceOptions } from './lines';
import type { OpsContext, OrderPlan } from './ops';
import { HISTORY_DAYS } from './ops';
import { insert, limaDay, limaToUtc, stmt, type Rng, type Stmt } from './util';

const QUOTE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const quoteCode = (rng: Rng): string => Array.from({ length: 6 }, () => rng.pick([...QUOTE_ALPHABET])).join('');

const QUOTE_NOTES = ['', '', 'Es para la promoción del colegio', 'Necesito para el 15 del próximo mes', '¿Hacen delivery a Chincha?',
  'Quiero el logo bordado en el pecho', 'Somos un equipo de fútbol de 18 jugadores'];
const STATUSES = [['new', 8], ['contacted', 7], ['won', 6], ['lost', 4]] as const;

/** Crea cotizaciones; devuelve los planes de pedido (las ganadas quedan ligadas a su pedido). */
export function simulateQuotes(ctx: OpsContext, nextId: IdGen, out: Stmt[]): OrderPlan[] {
  const { rng, catalog } = ctx;
  const plans: OrderPlan[] = [];
  const used = new Set<string>();
  const products = catalog.products.filter((p) => p.active);
  for (let i = 0; i < 25; i++) {
    const qty = rng.pick([6, 12, 12, 20, 24, 30, 50, 100]);
    const product = rng.pick(products);
    const variant = rng.pick(product.variants);
    const lines: QuoteLineInput[] = [{ kind: 'product', productId: product.id, variantId: variant.id, name: product.name,
      slug: product.slug, quantity: qty, tiers: product.tiers, variantLabel: [variant.size, variant.color].filter(Boolean).join(' / ') }];
    if (rng.chance(0.7)) {
      const service = rng.pick(catalog.services.filter((s) => s.tiers[0]?.minQty === 1));
      lines.push({ kind: 'service', serviceId: service.id, name: service.name, slug: service.slug, quantity: qty,
        tiers: service.tiers, options: pickServiceOptions(rng, service) });
    }
    const estimate = estimateQuote(lines);
    let code = quoteCode(rng);
    while (used.has(code)) code = quoteCode(rng);
    used.add(code);
    const status = rng.weighted(STATUSES);
    const customer = rng.pick(ctx.customers);
    const id = nextId('quotes');
    out.push(insert('quotes', { id, code, customer_name: customer.name, phone: customer.phone, note: rng.pick(QUOTE_NOTES),
      items_json: JSON.stringify(estimate.lines), estimated_total_cents: estimate.totalCents,
      has_unpriced_lines: estimate.hasUnpricedLines ? 1 : 0, status,
      created_at: limaToUtc(limaDay(-rng.int(0, 30)), rng.int(8 * 60, 23 * 60)) }));
    if (status === 'won') plans.push({ quoteId: id, customer });
  }
  // Pedidos sin cotización previa (llegaron directo al puesto).
  for (const customer of ctx.customers.filter((c) => c.type !== 'persona')) plans.push({ quoteId: null, customer });
  return plans;
}

const EVENTS_PER_STATEMENT = 200;

/** Vistas de ficha y clics en "cotizar" de los últimos 30 días (SQL literal: solo números y fechas generados aquí). */
export function simulateEvents(ctx: OpsContext, out: Stmt[]): void {
  const { rng, catalog } = ctx;
  const rows: string[] = [];
  const push = (productId: number | null, serviceId: number | null, type: string, at: string) =>
    rows.push(`(${productId ?? 'NULL'}, ${serviceId ?? 'NULL'}, '${type}', '${at}')`);
  for (let offset = -Math.min(30, HISTORY_DAYS); offset <= 0; offset++) {
    const day = limaDay(offset);
    const items = [
      ...catalog.products.filter((p) => p.active).map((p) => ({ p: p.id, s: null, hot: p.featured })),
      ...catalog.services.map((s) => ({ p: null, s: s.id, hot: s.featured })),
    ];
    for (const item of items) {
      const views = rng.int(0, item.hot ? 14 : 5);
      for (let v = 0; v < views; v++) {
        const at = limaToUtc(day, rng.int(7 * 60, 23 * 60 + 30));
        push(item.p, item.s, 'view', at);
        if (rng.chance(0.12)) push(item.p, item.s, 'quote_click', at);
      }
    }
  }
  for (let i = 0; i < rows.length; i += EVENTS_PER_STATEMENT) {
    out.push(stmt(`INSERT INTO events (product_id, service_id, type, created_at) VALUES ${rows.slice(i, i + EVENTS_PER_STATEMENT).join(', ')}`));
  }
}
