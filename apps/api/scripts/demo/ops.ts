/** Operación simulada: cajas, ventas, inventario, gastos y pedidos con abonos. */
import { formatOrderCode, formatReceiptNumber } from '@fa/shared';
import type { CatalogInfo, IdGen, ProductInfo } from './catalog';
import { customLine, haggle, lineRow, lineTotal, productLine, serviceLine, type Line } from './lines';
import type { CustomerInfo, LocationRow, Staff } from './people';
import { insert, isWeekend, limaDay, limaMinuteNow, limaToUtc, roundDown50, type Rng, type Stmt } from './util';

export const HISTORY_DAYS = 40;
const OPEN_MIN = 9 * 60;
const CLOSE_MIN = 19 * 60 + 30;

interface Session {
  id: number;
  locationId: number;
  day: string;
  openMin: number;
  closeMin: number;
  isOpen: boolean;
  opening: number;
  cashIn: number;
  cashOut: number;
}

export interface OpsContext {
  rng: Rng;
  nextId: IdGen;
  catalog: CatalogInfo;
  locations: LocationRow[];
  staff: Staff;
  customers: CustomerInfo[];
  paymentMethods: Map<string, boolean>;
  expenseCategories: Map<string, number>;
  /** Separados para respetar FKs: cajas antes que ventas/abonos/gastos. */
  sessionStmts: Stmt[];
  out: Stmt[];
  sessions: Map<string, Session>;
  receiptSeq: Map<number, number>;
}

const sessionKey = (locationId: number, day: string): string => `${locationId}|${day}`;
const sellable = (ctx: OpsContext): ProductInfo[] => ctx.catalog.products.filter((p) => p.active);
const posServices = (ctx: OpsContext) => ctx.catalog.services.filter((s) => s.tiers[0]?.minQty === 1);
const stockLocations = (ctx: OpsContext) => ctx.locations.filter((l) => l.kind !== 'services');

export function planSessions(ctx: OpsContext): void {
  const nowMin = limaMinuteNow();
  for (let offset = -HISTORY_DAYS; offset <= 0; offset++) {
    const day = limaDay(offset);
    for (const loc of ctx.locations) {
      if (offset < 0 && ctx.rng.chance(0.07)) continue; // días que el puesto no abrió
      const openMin = offset === 0 ? Math.max(0, Math.min(OPEN_MIN, nowMin - 5)) : OPEN_MIN + ctx.rng.int(0, 20);
      const closeMin = offset === 0 ? Math.min(CLOSE_MIN, nowMin - 1) : CLOSE_MIN + ctx.rng.int(0, 30);
      const opening = ctx.rng.pick([5000, 10000, 10000, 15000]);
      ctx.sessions.set(sessionKey(loc.id, day), { id: ctx.nextId('cash_sessions'), locationId: loc.id, day, openMin,
        closeMin, isOpen: offset === 0, opening, cashIn: 0, cashOut: 0 });
    }
  }
}

export function initialStock(ctx: OpsContext): void {
  const firstDay = limaDay(-HISTORY_DAYS - 2);
  const restockDay = limaDay(-18);
  for (const loc of stockLocations(ctx)) {
    const user = ctx.staff.sellerByLocation.get(loc.id);
    for (const p of ctx.catalog.products) {
      for (const v of p.variants) {
        const base = ctx.rng.int(6, 16) + (v.size === 'M' || v.size === 'L' ? 8 : 0);
        ctx.out.push(insert('inventory_movements', { variant_id: v.id, location_id: loc.id, qty_delta: base, type: 'production',
          note: 'Ingreso inicial de producción', user_id: user, created_at: limaToUtc(firstDay, 8 * 60) }));
        if (p.featured && ctx.rng.chance(0.6)) {
          ctx.out.push(insert('inventory_movements', { variant_id: v.id, location_id: loc.id, qty_delta: ctx.rng.int(6, 12),
            type: 'production', note: 'Reposición de taller', user_id: user, created_at: limaToUtc(restockDay, 8 * 60 + 30) }));
        }
      }
    }
  }
}

function saleLines(ctx: OpsContext, loc: LocationRow): Line[] {
  const { rng } = ctx;
  const count = rng.weighted([[1, 60], [2, 30], [3, 10]] as const);
  const lines: Line[] = [];
  for (let i = 0; i < count; i++) {
    const qty = rng.weighted([[1, 70], [2, 15], [3, 6], [rng.int(6, 11), 6], [rng.int(12, 30), 3]] as const);
    const wantsService = loc.kind === 'services' || (loc.kind === 'mixed' && rng.chance(0.3));
    let line: Line;
    if (wantsService) line = rng.chance(0.1) ? customLine(rng) : serviceLine(rng, rng.pick(posServices(ctx)), qty);
    else {
      const pool = sellable(ctx);
      const featured = pool.filter((p) => p.featured);
      line = productLine(rng, rng.chance(0.5) ? rng.pick(featured) : rng.pick(pool), qty);
    }
    lines.push(rng.chance(0.2) ? haggle(rng, line) : line);
  }
  return lines;
}

const SALE_METHODS = [['efectivo', 50], ['yape', 30], ['plin', 10], ['transferencia', 4], ['tarjeta', 6]] as const;
const VOID_REASONS = ['El cliente devolvió la prenda', 'Venta registrada dos veces', 'Error en la talla, se rehízo la venta'];

function recordSale(ctx: OpsContext, session: Session, loc: LocationRow, minute: number): void {
  const { rng } = ctx;
  const lines = saleLines(ctx, loc);
  const listTotal = lines.reduce((s, l) => s + l.listUnit * l.quantity, 0);
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const method = rng.weighted(SALE_METHODS);
  const isCash = ctx.paymentMethods.get(method) === true;
  const received = isCash ? Math.max(total, Math.ceil(total / rng.pick([1000, 2000, 5000])) * rng.pick([1000, 2000, 5000])) : null;
  const customer = rng.chance(0.15) ? rng.pick(ctx.customers) : null;
  const seq = ctx.receiptSeq.get(loc.id)!;
  ctx.receiptSeq.set(loc.id, seq + 1);
  const saleId = ctx.nextId('sales');
  const createdAt = limaToUtc(session.day, minute);
  const seller = ctx.staff.sellerByLocation.get(loc.id);
  const voided = !session.isOpen && rng.chance(0.03);

  ctx.out.push(insert('sales', { id: saleId, location_id: loc.id, session_id: session.id, receipt_series: loc.receipt_series,
    receipt_seq: seq, receipt_number: formatReceiptNumber(loc.receipt_series, seq), created_at: createdAt, created_by: seller,
    customer_id: customer?.id ?? null, customer_name: customer?.name ?? '', customer_document: customer?.document ?? '',
    list_total_cents: listTotal, total_cents: total, payment_method: method, cash_received_cents: received,
    client_uuid: rng.uuid(), voided_at: voided ? limaToUtc(session.day, minute + 25) : null,
    voided_by: voided ? ctx.staff.adminId : null, void_reason: voided ? rng.pick(VOID_REASONS) : null }));

  for (const line of lines) {
    ctx.out.push(insert('sale_items', { sale_id: saleId, ...lineRow(line) }));
    if (line.kind !== 'product') continue;
    ctx.out.push(insert('inventory_movements', { variant_id: line.variantId, location_id: loc.id, qty_delta: -line.quantity,
      type: 'sale', sale_id: saleId, user_id: seller, created_at: createdAt }));
    if (voided) {
      ctx.out.push(insert('inventory_movements', { variant_id: line.variantId, location_id: loc.id, qty_delta: line.quantity,
        type: 'sale_void', sale_id: saleId, note: 'Anulación de venta', user_id: ctx.staff.adminId,
        created_at: limaToUtc(session.day, minute + 25) }));
    }
  }
  if (isCash && !voided) session.cashIn += total;
}

export function simulateSales(ctx: OpsContext): void {
  for (const session of ctx.sessions.values()) {
    const loc = ctx.locations.find((l) => l.id === session.locationId)!;
    const [min, max] = loc.kind === 'retail' ? [5, 12] : loc.kind === 'services' ? [2, 6] : [4, 10];
    const boost = isWeekend(session.day) ? 1.4 : 1;
    const span = session.closeMin - session.openMin - 15;
    if (span <= 0) continue;
    const count = Math.round(ctx.rng.int(min, max) * boost * (session.isOpen ? span / (CLOSE_MIN - OPEN_MIN) : 1));
    const minutes = Array.from({ length: count }, () => session.openMin + 10 + ctx.rng.int(0, span)).sort((a, b) => a - b);
    for (const minute of minutes) recordSale(ctx, session, loc, minute);
  }
}

/** Gastos chicos pagados con el efectivo de la caja + gastos generales del negocio. */
export function simulateExpenses(ctx: OpsContext): void {
  const { rng } = ctx;
  const cat = (name: string) => ctx.expenseCategories.get(name)!;
  const add = (row: Record<string, unknown>) =>
    ctx.out.push(insert('expenses', { created_by: ctx.staff.adminId, paid_from_register: 0, session_id: null, ...row }));

  for (const s of ctx.sessions.values()) {
    if (!rng.chance(0.3) || s.closeMin - s.openMin < 60) continue;
    const [name, description, amount] = rng.pick([
      ['Insumos (hilos, vinil, tintas)', 'Hilos de bordar y agujas', rng.int(8, 40) * 100],
      ['Transporte', 'Mototaxi para recoger mercadería', rng.int(5, 15) * 100],
      ['Otros', 'Bolsas y etiquetas', rng.int(10, 25) * 100],
    ] as const);
    if (s.opening + s.cashIn - s.cashOut < amount) continue;
    s.cashOut += amount;
    add({ date: s.day, amount_cents: amount, category_id: cat(name), location_id: s.locationId, description, payment_method: 'efectivo',
      paid_from_register: 1, session_id: s.id, created_by: ctx.staff.sellerByLocation.get(s.locationId),
      created_at: limaToUtc(s.day, s.openMin + rng.int(30, Math.max(31, s.closeMin - s.openMin - 10))) });
  }

  for (let offset = -HISTORY_DAYS; offset <= 0; offset++) {
    const day = limaDay(offset);
    const at = limaToUtc(day, 12 * 60 + rng.int(0, 120));
    if (day.endsWith('-01') || offset === -HISTORY_DAYS) {
      for (const loc of ctx.locations) {
        add({ date: day, amount_cents: rng.int(60, 90) * 1000, category_id: cat('Alquiler de puestos'), location_id: loc.id,
          description: 'Alquiler mensual del puesto', payment_method: 'transferencia', created_at: at });
      }
      add({ date: day, amount_cents: rng.int(120, 180) * 100, category_id: cat('Servicios (luz, agua, internet)'), location_id: null,
        description: 'Recibo de luz del taller', payment_method: 'yape', created_at: at });
      add({ date: day, amount_cents: 9900, category_id: cat('Servicios (luz, agua, internet)'), location_id: null,
        description: 'Internet fibra', payment_method: 'tarjeta', created_at: at });
    }
    if (offset % 10 === 0) {
      add({ date: day, amount_cents: rng.int(80, 250) * 1000, category_id: cat('Telas'), location_id: null,
        description: rng.pick(['Rollos de jersey 20/1 (Gamarra)', 'Felpa perchada y rib', 'Piqué y drill para uniformes']),
        payment_method: 'transferencia', created_at: at });
    }
    if (new Date(`${day}T00:00:00Z`).getUTCDay() === 6) {
      add({ date: day, amount_cents: rng.int(1100, 1400) * 100, category_id: cat('Personal'), location_id: null,
        description: 'Pago semanal de costureras', payment_method: 'efectivo', created_at: at });
    }
    if (offset % 7 === 3) {
      add({ date: day, amount_cents: rng.int(5, 10) * 1000, category_id: cat('Publicidad'), location_id: null,
        description: 'Anuncios en Facebook e Instagram', payment_method: 'tarjeta', created_at: at });
    }
    if (offset === -25) {
      add({ date: day, amount_cents: 25000, category_id: cat('Mantenimiento de máquinas'), location_id: null,
        description: 'Mantenimiento de bordadora', payment_method: 'efectivo', created_at: at });
    }
  }
}

export function simulateTransfersAndAdjustments(ctx: OpsContext): void {
  const [from, to] = stockLocations(ctx);
  if (!from || !to) return;
  for (const offset of [-30, -12, -4]) {
    const day = limaDay(offset);
    const transferId = ctx.rng.uuid();
    const product = ctx.rng.pick(sellable(ctx).filter((p) => p.featured));
    for (const v of product.variants.slice(0, 4)) {
      const qty = ctx.rng.int(2, 6);
      const base = { variant_id: v.id, transfer_id: transferId, note: `Envío a ${to.slug}`, user_id: ctx.staff.adminId };
      ctx.out.push(insert('inventory_movements', { ...base, location_id: from.id, qty_delta: -qty, type: 'transfer_out', created_at: limaToUtc(day, 8 * 60 + 40) }));
      ctx.out.push(insert('inventory_movements', { ...base, location_id: to.id, qty_delta: qty, type: 'transfer_in', created_at: limaToUtc(day, 10 * 60) }));
    }
  }
  const v = ctx.rng.pick(sellable(ctx)).variants[0]!;
  ctx.out.push(insert('inventory_movements', { variant_id: v.id, location_id: from.id, qty_delta: -2, type: 'adjustment',
    note: 'Conteo físico: 2 prendas con falla de costura', user_id: ctx.staff.adminId, created_at: limaToUtc(limaDay(-9), 19 * 60) }));
}

/** Cierra (o deja abierta, si es de hoy) cada caja con su esperado y contado. */
export function emitSessions(ctx: OpsContext): void {
  for (const s of ctx.sessions.values()) {
    const seller = ctx.staff.sellerByLocation.get(s.locationId);
    const base = { id: s.id, location_id: s.locationId, opened_at: limaToUtc(s.day, s.openMin), opened_by: seller, opening_cash_cents: s.opening };
    if (s.isOpen) {
      ctx.sessionStmts.push(insert('cash_sessions', base));
      continue;
    }
    const expected = Math.max(0, s.opening + s.cashIn - s.cashOut);
    const diff = ctx.rng.chance(0.8) ? 0 : ctx.rng.pick([-500, -200, -100, 100, 300]);
    const counted = Math.max(0, expected + diff);
    const notes = diff < 0 ? `Faltante de S/ ${(-diff / 100).toFixed(2)}` : diff > 0 ? 'Sobró sencillo' : '';
    ctx.sessionStmts.push(insert('cash_sessions', { ...base, closed_at: limaToUtc(s.day, s.closeMin), closed_by: seller,
      counted_cash_cents: counted, expected_cash_cents: expected, notes }));
  }
}

export interface OrderPlan {
  quoteId: number | null;
  customer: CustomerInfo;
}

const ORDER_STATUSES = ['delivered', 'delivered', 'cancelled', 'delivered', 'delivered', 'delivered', 'ready', 'delivered',
  'in_production', 'cancelled', 'ready', 'in_production', 'in_production', 'pending', 'pending', 'pending'] as const;

function orderLines(ctx: OpsContext): Line[] {
  const { rng } = ctx;
  const qty = rng.pick([12, 15, 20, 24, 30, 40, 50, 60]);
  const base = rng.pick(sellable(ctx).filter((p) => p.featured || p.slug.startsWith('polo') || p.slug.startsWith('casaca')));
  const lines: Line[] = [productLine(rng, base, qty)];
  const deco = posServices(ctx).filter((s) => ['bordado-computarizado', 'estampado-textil', 'sublimado-localizado'].includes(s.slug));
  if (rng.chance(0.8) && deco.length > 0) lines.push(serviceLine(rng, rng.pick(deco), qty));
  if (rng.chance(0.3)) lines.push({ ...customLine(rng), description: 'Diseño y digitalización de logo', listUnit: 3000, unit: 3000 });
  return lines.map((l) => (rng.chance(0.3) ? haggle(rng, l) : l));
}

function addPayment(ctx: OpsContext, orderId: number, locationId: number, day: string, minute: number, amount: number, note: string): void {
  const session = ctx.sessions.get(sessionKey(locationId, day));
  const usable = session && minute > session.openMin && minute < session.closeMin;
  const method = usable && ctx.rng.chance(0.6) ? 'efectivo' : ctx.rng.pick(['yape', 'transferencia']);
  if (method === 'efectivo') session!.cashIn += amount;
  ctx.out.push(insert('order_payments', { order_id: orderId, location_id: locationId, cash_session_id: method === 'efectivo' ? session!.id : null,
    amount_cents: amount, payment_method: method, note, client_uuid: ctx.rng.uuid(), created_at: limaToUtc(day, minute),
    created_by: ctx.staff.sellerByLocation.get(locationId) }));
}

export function simulateOrders(ctx: OpsContext, plans: OrderPlan[]): void {
  const { rng } = ctx;
  const offsets = ORDER_STATUSES.map((_, i) => -38 + i * 2 + rng.int(0, 1));
  ORDER_STATUSES.forEach((status, i) => {
    const plan = plans[i % plans.length]!;
    const lines = orderLines(ctx);
    const loc = rng.pick(stockLocations(ctx));
    const day = limaDay(offsets[i]!);
    const minute = 10 * 60 + rng.int(0, 420);
    const id = ctx.nextId('orders');
    const number = id;
    const total = lines.reduce((s, l) => s + lineTotal(l), 0);
    const listTotal = lines.reduce((s, l) => s + l.listUnit * l.quantity, 0);
    const doneOffset = Math.min(-1, offsets[i]! + rng.int(7, 14));
    const doneDay = limaDay(doneOffset);
    const seller = ctx.staff.sellerByLocation.get(loc.id);
    const delivered = status === 'delivered';
    const cancelled = status === 'cancelled';
    ctx.out.push(insert('orders', { id, number, code: formatOrderCode(number), location_id: loc.id, customer_id: plan.customer.id,
      customer_name: plan.customer.name, customer_phone: plan.customer.phone, quote_id: plan.quoteId, status,
      list_total_cents: listTotal, total_cents: total, due_date: limaDay(offsets[i]! + rng.int(10, 20)),
      notes: rng.pick(['', 'Logo en el pecho izquierdo', 'Entregar en bolsas individuales con talla', 'Confirmar colores antes de producir']),
      client_uuid: rng.uuid(), created_at: limaToUtc(day, minute), created_by: seller,
      updated_at: limaToUtc(delivered || cancelled ? doneDay : day, minute),
      delivered_at: delivered ? limaToUtc(doneDay, 16 * 60) : null, delivered_by: delivered ? seller : null,
      cancelled_at: cancelled ? limaToUtc(doneDay, 11 * 60) : null, cancelled_by: cancelled ? ctx.staff.adminId : null,
      cancel_reason: cancelled ? 'El cliente desistió del pedido' : null }));
    for (const line of lines) ctx.out.push(insert('order_items', { order_id: id, ...lineRow(line) }));
    if (cancelled) return;

    const advance = roundDown50(total * 0.5);
    addPayment(ctx, id, loc.id, day, minute + 5, advance, 'Adelanto 50 %');
    if (delivered) {
      addPayment(ctx, id, loc.id, doneDay, 16 * 60 - 10, total - advance, 'Saldo contra entrega');
      for (const line of lines.filter((l) => l.kind === 'product')) {
        ctx.out.push(insert('inventory_movements', { variant_id: line.variantId, location_id: loc.id, qty_delta: -line.quantity,
          type: 'order_delivery', order_id: id, note: formatOrderCode(number), user_id: seller, created_at: limaToUtc(doneDay, 16 * 60) }));
      }
    } else if (status === 'ready' && rng.chance(0.5)) {
      addPayment(ctx, id, loc.id, doneDay, 12 * 60, roundDown50((total - advance) / 2), 'Segundo abono');
    }
  });
}
