import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import { formatPEN, marginPct, type PeriodTotals, type ReportSummary } from '@fa/shared';
import { deltaTone, formatDelta, profitText, type DeltaTone } from '../../lib/ops/reportView';
import { Stitched } from '../ops/Stitched';

const ICON = { up: ArrowUp, down: ArrowDown, flat: ArrowRight } as const;

function Delta({ pct, higherIsBetter = true, compare }: { pct: number | null; higherIsBetter?: boolean; compare: boolean }) {
  if (!compare) return null;
  const tone: DeltaTone = deltaTone(pct, higherIsBetter);
  const Icon = ICON[pct === null || pct === 0 ? 'flat' : pct > 0 ? 'up' : 'down'];
  return (
    <span className={tone === 'down' ? 'inline-flex items-center gap-1 text-sm font-bold text-[#08507f] underline decoration-dotted' : 'inline-flex items-center gap-1 text-sm font-semibold text-[#1279bb]'}>
      <Icon className="size-3.5" aria-hidden="true" /> {formatDelta(pct)} vs. período anterior
    </span>
  );
}

function Kpi({ label, value, delta }: { label: string; value: string; delta: React.ReactNode }) {
  return (
    <Stitched className="grid gap-1 p-4">
      <span className="font-display text-xs font-bold uppercase tracking-[0.1em] text-text-muted">{label}</span>
      <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#0a6aa8]">{value}</span>
      {delta}
    </Stitched>
  );
}

interface KpiRowProps {
  summary: ReportSummary;
  compare: boolean;
}

/** Ingresos (ventas + abonos), gastos y utilidad del período, con variación frente al anterior. */
export function KpiRow({ summary, compare }: KpiRowProps) {
  const now: PeriodTotals = summary.current;
  const margin = marginPct(now.profitCents, now.incomeCents);
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Kpi label="Ingresos" value={formatPEN(now.incomeCents)} delta={<Delta pct={summary.deltaPct.income} compare={compare} />} />
      <Kpi label="Gastos" value={formatPEN(now.expensesCents)} delta={<Delta pct={summary.deltaPct.expenses} higherIsBetter={false} compare={compare} />} />
      <Kpi label="Utilidad" value={profitText(now.profitCents, margin)} delta={<Delta pct={summary.deltaPct.profit} compare={compare} />} />
    </div>
  );
}
