import { formatPEN, type CashSessionTotals } from '@fa/shared';
import { Stitched } from '../Stitched';

interface CashSummaryCardProps {
  summary: CashSessionTotals;
  /** Solo si hay efectivo esperado (caja abierta o cuadrada). */
  expectedCashCents?: number;
}

function Row({ label, value, strong, hint }: { label: string; value: string; strong?: boolean; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={strong ? 'font-display text-base font-extrabold uppercase text-[#0a6aa8]' : 'text-sm text-text-muted'}>
        {label}
        {hint && <span className="block text-xs font-normal normal-case text-text-muted">{hint}</span>}
      </dt>
      <dd className={strong ? 'font-display text-2xl font-extrabold tabular-nums text-[#0a6aa8]' : 'font-semibold tabular-nums'}>{value}</dd>
    </div>
  );
}

/** Ingresos de la sesión de caja: ventas + abonos, por método, y el efectivo que debería haber. */
export function CashSummaryCard({ summary, expectedCashCents }: CashSummaryCardProps) {
  return (
    <Stitched className="p-4">
      <dl className="divide-y divide-dashed divide-[#0a6aa8]/20">
        <Row label="Apertura" value={formatPEN(summary.openingCashCents)} />
        <Row label={`Ventas (${summary.salesCount})`} value={formatPEN(summary.salesTotalCents)} hint={summary.voidedSalesCount > 0 ? `${summary.voidedSalesCount} anuladas` : undefined} />
        <Row label={`Abonos de pedidos (${summary.orderPaymentsCount})`} value={formatPEN(summary.orderPaymentsCents)} />
        <Row label="Gastos pagados de caja" value={`-${formatPEN(summary.cashExpensesCents)}`} />
        {summary.salesDiscountCents !== 0 && <Row label="Regateo en ventas" value={formatPEN(summary.salesDiscountCents)} />}
        <Row label="Ingresos de la sesión" value={formatPEN(summary.incomeCents)} strong />
        {expectedCashCents !== undefined && <Row label="Efectivo esperado" value={formatPEN(expectedCashCents)} strong hint="Apertura + efectivo cobrado − gastos de caja" />}
      </dl>
      {summary.byMethod.length > 0 && (
        <ul className="mt-3 grid gap-1 border-t-2 border-dashed border-[#0a6aa8]/20 pt-3 text-sm">
          {summary.byMethod.map((method) => (
            <li key={method.paymentMethod} className="flex justify-between">
              <span>
                {method.label} <span className="text-text-muted">({method.count})</span>
              </span>
              <span className="font-semibold tabular-nums">{formatPEN(method.totalCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </Stitched>
  );
}
