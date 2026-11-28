import { Hono } from 'hono';
import { todayLocal, type PeriodTotals, type ReportQuery, type SalesByPaymentRow } from '@fa/shared';
import type { AppEnv } from '../env';
import { requireAuth } from '../middleware/auth';
import { optionalIdQuery } from '../lib/period';
import { toPeriodTotals, type TotalsRow } from '../lib/report-aggregate';
import { byPaymentStatement, totalsStatement } from '../lib/report-queries';
import { assertLocationInScope, sellerLocationId } from '../lib/session-access';
import { businessReportRoutes } from './reports-business';

/**
 * Ingresos del día de un puesto, sin gastos ni utilidad (un seller no los ve).
 * TODO(shared): mover a `reports.ts` de @fa/shared cuando se pueda tocar el paquete.
 */
export type TodayReport = { date: string; locationId: number | null; byPayment: SalesByPaymentRow[] } & Pick<
  PeriodTotals,
  'incomeCents' | 'salesCents' | 'orderPaymentsCents' | 'salesCount' | 'averageTicketCents'
>;

export const reportRoutes = new Hono<AppEnv>();
reportRoutes.use('*', requireAuth);

/** `GET /reports/today`: seller → su puesto; admin → `?locationId=` o todos. */
reportRoutes.get('/today', async (c) => {
  const db = c.env.DB;
  const scope = await sellerLocationId(db, c.get('user'));
  const requested = optionalIdQuery(c, 'locationId');
  if (scope !== null && requested !== undefined) assertLocationInScope(scope, requested);
  const locationId = scope ?? requested;
  const date = todayLocal();
  const query: ReportQuery = { from: date, to: date, ...(locationId === undefined ? {} : { locationId }) };

  const [totals, payments] = await db.batch([totalsStatement(db, query), byPaymentStatement(db, query)]);
  const t = toPeriodTotals(totals!.results[0] as unknown as TotalsRow);
  const body: TodayReport = {
    date,
    locationId: locationId ?? null,
    incomeCents: t.incomeCents,
    salesCents: t.salesCents,
    orderPaymentsCents: t.orderPaymentsCents,
    salesCount: t.salesCount,
    averageTicketCents: t.averageTicketCents,
    byPayment: payments!.results as unknown as SalesByPaymentRow[],
  };
  return c.json(body);
});

// Todo lo demás: solo owner/admin (el rol se exige en el sub-router).
reportRoutes.route('/', businessReportRoutes);
