import { Hono } from 'hono';
import {
  autoGranularity,
  comparisonRange,
  discountPercent,
  todayLocal,
  type DiscountBySellerRow,
  type ExpensesByCategoryReport,
  type LocationReportRow,
  type NegativeStockRow,
  type ReceivablesReport,
  type ReportSummary,
  type SalesByHourRow,
  type SalesByPaymentRow,
  type TimeseriesReport,
  type TopProductRow,
  type TopProductsReport,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { requireRole } from '../middleware/auth';
import { badRequest } from '../lib/http-error';
import { optionalIdQuery } from '../lib/period';
import {
  bucketTimeseries,
  fillHours,
  groupCategories,
  toDeltas,
  toPeriodTotals,
  type CategoryAmountRow,
  type DayAmountRow,
  type KeyedCountRow,
  type TotalsRow,
} from '../lib/report-aggregate';
import {
  byLocationStatement,
  byPaymentStatement,
  discountsBySellerStatement,
  expensesByCategoryStatement,
  expensesByDayStatement,
  incomeByDayStatement,
  negativeStockStatement,
  receivablesStatement,
  salesByHourStatement,
  topProductsStatement,
  totalsStatement,
} from '../lib/report-queries';
import { parseGranularityOr, parseReportQuery } from '../lib/report-range';

/**
 * Reportes del dashboard (solo owner/admin). Se montan bajo `reportRoutes`, que
 * ya exige sesión; acá se exige el rol. Todos aceptan `from`, `to` y `locationId`.
 */
export const businessReportRoutes = new Hono<AppEnv>();
businessReportRoutes.use('*', requireRole('owner', 'admin'));

const TOP_LIMIT_DEFAULT = 10;
const TOP_LIMIT_MAX = 50;
const EMPTY_TOTALS: TotalsRow = { salesCount: 0, salesCents: 0, discountCents: 0, orderPaymentsCents: 0, expensesCents: 0 };

function parseLimit(raw: string | undefined): number {
  if (raw === undefined || raw === '') return TOP_LIMIT_DEFAULT;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > TOP_LIMIT_MAX) {
    throw badRequest(`limit inválido (entero entre 1 y ${TOP_LIMIT_MAX})`);
  }
  return limit;
}

const rowsOf = <T>(result: D1Result | undefined): T[] => (result?.results ?? []) as T[];

businessReportRoutes.get('/summary', async (c) => {
  const query = parseReportQuery(c);
  const previousRange = comparisonRange(query);
  const db = c.env.DB;
  const [now, before] = await db.batch([totalsStatement(db, query), totalsStatement(db, { ...query, ...previousRange })]);
  const current = toPeriodTotals(rowsOf<TotalsRow>(now)[0] ?? EMPTY_TOTALS);
  const previous = toPeriodTotals(rowsOf<TotalsRow>(before)[0] ?? EMPTY_TOTALS);
  const body: ReportSummary = {
    range: { from: query.from, to: query.to },
    previousRange,
    current,
    previous,
    deltaPct: toDeltas(current, previous),
  };
  return c.json(body);
});

businessReportRoutes.get('/timeseries', async (c) => {
  const query = parseReportQuery(c);
  const granularity = parseGranularityOr(c, autoGranularity(query));
  const db = c.env.DB;
  const [income, expenses] = await db.batch([incomeByDayStatement(db, query), expensesByDayStatement(db, query)]);
  const body: TimeseriesReport = {
    range: { from: query.from, to: query.to },
    granularity,
    points: bucketTimeseries(query, granularity, rowsOf<DayAmountRow>(income), rowsOf<DayAmountRow>(expenses)),
  };
  return c.json(body);
});

businessReportRoutes.get('/top-products', async (c) => {
  const query = parseReportQuery(c);
  const limit = parseLimit(c.req.query('limit'));
  const db = c.env.DB;
  const [byQuantity, byAmount] = await db.batch([
    topProductsStatement(db, query, 'quantity', limit),
    topProductsStatement(db, query, 'amount', limit),
  ]);
  const body: TopProductsReport = {
    range: { from: query.from, to: query.to },
    byQuantity: rowsOf<TopProductRow>(byQuantity),
    byAmount: rowsOf<TopProductRow>(byAmount),
  };
  return c.json(body);
});

businessReportRoutes.get('/by-location', async (c) => {
  const rows = await byLocationStatement(c.env.DB, parseReportQuery(c)).all<Omit<LocationReportRow, 'incomeCents'>>();
  const body: LocationReportRow[] = rows.results.map((r) => ({ ...r, incomeCents: r.salesCents + r.orderPaymentsCents }));
  return c.json(body);
});

businessReportRoutes.get('/discounts-by-seller', async (c) => {
  const rows = await discountsBySellerStatement(c.env.DB, parseReportQuery(c)).all<Omit<DiscountBySellerRow, 'discountPct'>>();
  const body: DiscountBySellerRow[] = rows.results.map((r) => ({
    ...r,
    discountPct: discountPercent(r.listTotalCents, r.totalCents),
  }));
  return c.json(body);
});

/** Foto actual (sin rango): pedidos abiertos con saldo. Acepta `locationId`. */
businessReportRoutes.get('/receivables', async (c) => {
  const row = await receivablesStatement(c.env.DB, optionalIdQuery(c, 'locationId'), todayLocal()).first<ReceivablesReport>();
  const body: ReceivablesReport = row ?? { ordersCount: 0, balanceCents: 0, overdueCount: 0 };
  return c.json(body);
});

businessReportRoutes.get('/by-payment', async (c) => {
  const rows = await byPaymentStatement(c.env.DB, parseReportQuery(c)).all<SalesByPaymentRow>();
  return c.json(rows.results satisfies SalesByPaymentRow[]);
});

businessReportRoutes.get('/by-hour', async (c) => {
  const rows = await salesByHourStatement(c.env.DB, parseReportQuery(c)).all<KeyedCountRow>();
  return c.json(fillHours(rows.results) satisfies SalesByHourRow[]);
});

businessReportRoutes.get('/expenses-by-category', async (c) => {
  const query = parseReportQuery(c);
  const { results } = await expensesByCategoryStatement(c.env.DB, query).all<CategoryAmountRow>();
  const rows = groupCategories(results);
  const body: ExpensesByCategoryReport = {
    range: { from: query.from, to: query.to },
    totalCents: rows.reduce((sum, r) => sum + r.totalCents, 0),
    rows,
  };
  return c.json(body);
});

businessReportRoutes.get('/negative-stock', async (c) => {
  const rows = await negativeStockStatement(c.env.DB, optionalIdQuery(c, 'locationId')).all<NegativeStockRow>();
  return c.json(rows.results satisfies NegativeStockRow[]);
});
