import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatPEN, todayLocal, type ReportRange } from '@fa/shared';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState } from '../components/ops/shared';
import { RankedBars, ReportCard, TimeseriesBars, type BarRow } from '../components/reports/Bars';
import { KpiRow } from '../components/reports/KpiRow';
import { PeriodBar } from '../components/reports/PeriodBar';
import { IncomeSplit, LoadCard, Receivables, TopProducts } from '../components/reports/ReportSections';
import { useActiveLocation } from '../lib/ops/hooks';
import { useReports } from '../lib/ops/reportHooks';
import { previousRange, rangeLabel, resolvePeriod, type PeriodChoice } from '../lib/ops/reportView';

/** /reportes (admin): ingresos = ventas + abonos, gastos, utilidad, regateo, saldos y stock negativo. */
export default function ReportsPage() {
  const active = useActiveLocation();
  const today = todayLocal();
  const [choice, setChoice] = useState<PeriodChoice>('mes');
  const [custom, setCustom] = useState<ReportRange>({ from: today, to: today });
  const [stall, setStall] = useState('');
  const [compare, setCompare] = useState(true);
  const range = useMemo(() => resolvePeriod(choice, custom, today), [choice, custom, today]);
  const query = useMemo(() => ({ ...range, ...(stall ? { locationId: Number(stall) } : {}) }), [range, stall]);
  const reports = useReports(query);
  const stallName = (id: number) => active.locations.find((l) => l.id === id)?.name ?? `Puesto ${id}`;
  const subtitle = `${rangeLabel(range)}${compare ? ` · vs. ${rangeLabel(previousRange(range))}` : ''}`;

  return (
    <div className="grid gap-4">
      <PageHeader title="Reportes" subtitle={subtitle} />
      <PeriodBar choice={choice} onChoice={setChoice} custom={custom} onCustom={setCustom} stalls={active.locations} stall={stall} onStall={setStall} compare={compare} onCompare={setCompare} />
      <QueryState loading={reports.summary.loading} error={reports.summary.error} onRetry={reports.summary.refetch} skeletonClass="h-28">
        {reports.summary.data && (
          <>
            <KpiRow summary={reports.summary.data} compare={compare} />
            <div className="grid gap-4 lg:grid-cols-2">
              <IncomeSplit summary={reports.summary.data} />
              <LoadCard title="Ingresos y gastos en el tiempo" state={reports.series}>{(data) => <TimeseriesBars report={data} />}</LoadCard>
            </div>
          </>
        )}
      </QueryState>
      <div className="grid gap-4 lg:grid-cols-2">
        <LoadCard title="Productos más vendidos" state={reports.top}>{(data) => <TopProducts report={data} />}</LoadCard>
        <LoadCard title="Por puesto" state={reports.byLocation}>
          {(rows) => (
            <RankedBars
              rows={rows.map((row): BarRow => ({ key: String(row.locationId), label: row.name, value: row.incomeCents, hint: `Ventas ${formatPEN(row.salesCents)} · abonos ${formatPEN(row.orderPaymentsCents)} · regateo ${formatPEN(row.discountCents)}` }))}
            />
          )}
        </LoadCard>
        <LoadCard title="Regateo por vendedor" state={reports.discounts}>
          {(rows) => (
            <RankedBars
              rows={rows.map((row, index): BarRow => ({ key: `${row.userId ?? 'x'}-${index}`, label: row.name, value: Math.max(0, row.discountCents), display: `${formatPEN(row.discountCents)}${row.discountPct === null ? '' : ` (${row.discountPct}%)`}`, hint: `${row.salesCount} ventas · lista ${formatPEN(row.listTotalCents)} → cobrado ${formatPEN(row.totalCents)}` }))}
            />
          )}
        </LoadCard>
        <LoadCard title="Saldos por cobrar" state={reports.receivables}>{(data) => <Receivables data={data} />}</LoadCard>
        <LoadCard title="Por método de pago" state={reports.byPayment}>
          {(rows) => <RankedBars rows={rows.map((row): BarRow => ({ key: row.paymentMethod, label: row.label, value: row.totalCents, hint: `${row.count} cobros` }))} />}
        </LoadCard>
        <LoadCard title="Gastos por categoría" state={reports.expenses}>
          {(data) => <RankedBars rows={data.rows.map((row): BarRow => ({ key: String(row.categoryId), label: row.name, value: row.totalCents }))} empty="No hubo gastos en este período." />}
        </LoadCard>
      </div>
      <ReportCard title="Stock negativo (a corregir con un ajuste)">
        <QueryState loading={reports.negative.loading} error={reports.negative.error} onRetry={reports.negative.refetch} skeletonClass="h-20">
          {(reports.negative.data ?? []).length === 0 ? (
            <p className="text-sm text-text-muted">No hay variantes con stock negativo.</p>
          ) : (
            <ul className="grid gap-1.5">
              {(reports.negative.data ?? []).map((row) => (
                <li key={`${row.variantId}-${row.locationId}`} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words">
                    <AlertTriangle className="mr-1.5 inline size-4 text-[#08507f]" aria-hidden="true" />
                    {row.productName} {row.variantLabel && `· ${row.variantLabel}`} <span className="text-text-muted">({stallName(row.locationId)})</span>
                  </span>
                  <b className="tabular-nums text-[#08507f]">{row.quantity}</b>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </ReportCard>
    </div>
  );
}
