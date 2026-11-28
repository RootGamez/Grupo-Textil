import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatPEN, type ReportSummary, type TopProductsReport } from '@fa/shared';
import type { AsyncState } from '../../hooks/useAsync';
import { QueryState } from '../ops/shared';
import { SegmentedControl } from '../ui/SegmentedControl';
import { RankedBars, ReportCard, type BarRow } from './Bars';

type Loadable<T> = AsyncState<T> & { refetch: () => void };

/** Tarjeta que carga sola: error o esqueleto sin tumbar el resto del reporte. */
export function LoadCard<T>({ title, state, children }: { title: string; state: Loadable<T>; children: (data: T) => ReactNode }) {
  return (
    <ReportCard title={title}>
      <QueryState loading={state.loading} error={state.error} onRetry={state.refetch} skeletonClass="h-28">
        {state.data !== undefined && children(state.data)}
      </QueryState>
    </ReportCard>
  );
}

export function IncomeSplit({ summary }: { summary: ReportSummary }) {
  const { salesCents, orderPaymentsCents, salesCount, averageTicketCents, discountCents } = summary.current;
  const rows: BarRow[] = [
    { key: 'sales', label: `Ventas (${salesCount})`, value: salesCents, hint: averageTicketCents === null ? undefined : `Ticket promedio ${formatPEN(averageTicketCents)}` },
    { key: 'payments', label: 'Abonos de pedidos', value: orderPaymentsCents },
  ];
  return (
    <ReportCard title="De dónde viene el ingreso">
      <RankedBars rows={rows} />
      <p className="text-sm text-text-muted">Regateo del período: {formatPEN(discountCents)} menos que el precio de lista.</p>
    </ReportCard>
  );
}

export function TopProducts({ report }: { report: TopProductsReport }) {
  const [by, setBy] = useState<'quantity' | 'amount'>('quantity');
  const source = by === 'quantity' ? report.byQuantity : report.byAmount;
  const rows: BarRow[] = source.map((row, index) => ({
    key: `${row.description}-${row.variantLabel}-${index}`,
    label: row.variantLabel ? `${row.description} · ${row.variantLabel}` : row.description,
    value: by === 'quantity' ? row.quantity : row.totalCents,
    display: by === 'quantity' ? `${row.quantity} u.` : formatPEN(row.totalCents),
    hint: `${formatPEN(row.totalCents)} · regateo ${formatPEN(row.discountCents)}`,
  }));
  return (
    <>
      <SegmentedControl aria-label="Ordenar" fullWidth value={by} onValueChange={(value) => setBy(value === 'amount' ? 'amount' : 'quantity')} options={[{ value: 'quantity', label: 'Por cantidad' }, { value: 'amount', label: 'Por monto' }]} />
      <RankedBars rows={rows} />
    </>
  );
}

export function Receivables({ data }: { data: { ordersCount: number; balanceCents: number; overdueCount: number } }) {
  return (
    <div className="grid gap-1">
      <p className="font-display text-3xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(data.balanceCents)}</p>
      <p className="text-sm text-text-muted">
        {data.ordersCount} pedido(s) con saldo
        {data.overdueCount > 0 ? ` · ${data.overdueCount} atrasado(s)` : ''}
      </p>
      <Link to="/pedidos" className="inline-flex min-h-11 items-center font-display text-sm font-extrabold uppercase text-[#0a6aa8] underline-offset-4 hover:underline">
        Ver pedidos pendientes
      </Link>
    </div>
  );
}
