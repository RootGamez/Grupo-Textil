/**
 * Contrato de los reportes del dashboard. Dinero en céntimos; rangos en días
 * locales de Lima 'YYYY-MM-DD', inclusivos en ambos extremos. Todos aceptan
 * un filtro opcional `locationId` (sin él = los 3 puestos).
 *
 * Ingresos = ventas no anuladas (por created_at) + abonos de pedidos no
 * anulados (por created_at del abono). Un pedido nunca genera venta: no hay
 * doble conteo.
 */

export type ReportGranularity = 'day' | 'week' | 'month';

export interface ReportRange {
  from: string;
  to: string;
}

export interface ReportQuery extends ReportRange {
  locationId?: number;
}

export interface PeriodTotals {
  /** salesCents + orderPaymentsCents. */
  incomeCents: number;
  salesCents: number;
  orderPaymentsCents: number;
  expensesCents: number;
  profitCents: number;
  salesCount: number;
  /** salesCents / salesCount; null sin ventas. */
  averageTicketCents: number | null;
  /** Σ (lista − real) de las ventas: lo que se dejó de cobrar por regateo. */
  discountCents: number;
}

/** Variación porcentual vs el período anterior; null cuando el anterior fue 0. */
export interface PeriodDeltas {
  income: number | null;
  expenses: number | null;
  profit: number | null;
  salesCount: number | null;
  averageTicket: number | null;
}

export interface ReportSummary {
  range: ReportRange;
  previousRange: ReportRange;
  current: PeriodTotals;
  previous: PeriodTotals;
  deltaPct: PeriodDeltas;
}

export interface TimeseriesPoint {
  /** Primer día del bucket como 'YYYY-MM-DD'. */
  bucket: string;
  incomeCents: number;
  expensesCents: number;
}

export interface TimeseriesReport {
  range: ReportRange;
  granularity: ReportGranularity;
  points: TimeseriesPoint[];
}

export interface TopProductRow {
  description: string;
  variantLabel: string;
  quantity: number;
  totalCents: number;
  discountCents: number;
}

export interface TopProductsReport {
  range: ReportRange;
  byQuantity: TopProductRow[];
  byAmount: TopProductRow[];
}

/** Ingresos por puesto (ventas + abonos cobrados en ese puesto). */
export interface LocationReportRow {
  locationId: number;
  name: string;
  salesCount: number;
  salesCents: number;
  orderPaymentsCents: number;
  incomeCents: number;
  discountCents: number;
}

/** Regateo por vendedor: cuánto descuenta cada uno sobre el precio de lista. */
export interface DiscountBySellerRow {
  userId: number | null;
  name: string;
  salesCount: number;
  listTotalCents: number;
  totalCents: number;
  discountCents: number;
  /** discount / listTotal con un decimal; null si listTotal = 0. */
  discountPct: number | null;
}

/** Saldos por cobrar: pedidos abiertos (no entregados ni cancelados) con saldo > 0. */
export interface ReceivablesReport {
  ordersCount: number;
  balanceCents: number;
  /** Con due_date anterior a hoy. */
  overdueCount: number;
}

export interface SalesByHourRow {
  hour: number;
  salesCount: number;
  totalCents: number;
}

export interface SalesByWeekdayRow {
  /** ISO: 1 = lunes … 7 = domingo. */
  weekday: number;
  salesCount: number;
  totalCents: number;
}

export interface SalesByPaymentRow {
  paymentMethod: string;
  label: string;
  count: number;
  totalCents: number;
}

export interface ExpenseCategoryReportChild {
  categoryId: number;
  name: string;
  totalCents: number;
}

export interface ExpenseCategoryReportRow {
  categoryId: number;
  name: string;
  color: string | null;
  totalCents: number;
  directCents: number;
  children: ExpenseCategoryReportChild[];
}

export interface ExpensesByCategoryReport {
  range: ReportRange;
  totalCents: number;
  rows: ExpenseCategoryReportRow[];
}

/** Variantes con stock negativo (vendidas sin stock cargado): a corregir con ajuste. */
export interface NegativeStockRow {
  variantId: number;
  locationId: number;
  productName: string;
  variantLabel: string;
  quantity: number;
}
