/**
 * Utilidades de presentación de reportes (puras): períodos, deltas, barras.
 */
import {
  QUICK_PERIODS,
  comparisonRange,
  formatPEN,
  resolveQuickPeriod,
  type QuickPeriod,
  type ReportRange,
} from '@fa/shared';
import { formatLocalDay } from './orderView';

export const PERIOD_LABELS: Record<QuickPeriod, string> = {
  hoy: 'Hoy',
  ayer: 'Ayer',
  '7d': '7 días',
  '30d': '30 días',
  mes: 'Este mes',
  'mes-pasado': 'Mes pasado',
  anio: 'Este año',
};

export const PERIOD_OPTIONS = QUICK_PERIODS.map((value) => ({ value, label: PERIOD_LABELS[value] }));

export type PeriodChoice = QuickPeriod | 'custom';

export function resolvePeriod(choice: PeriodChoice, custom: ReportRange, today: string): ReportRange {
  return choice === 'custom' ? custom : resolveQuickPeriod(choice, today);
}

export function rangeLabel(range: ReportRange): string {
  return range.from === range.to ? formatLocalDay(range.from) : `${formatLocalDay(range.from)} – ${formatLocalDay(range.to)}`;
}

export const previousRange = comparisonRange;

/** "+12.5%" / "-3%" / "—" cuando no hay base de comparación. */
export function formatDelta(pct: number | null): string {
  if (pct === null) return '—';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct}%`;
}

export type DeltaTone = 'up' | 'down' | 'flat';

/** `higherIsBetter=false` para gastos: subir es "malo". */
export function deltaTone(pct: number | null, higherIsBetter = true): DeltaTone {
  if (pct === null || pct === 0) return 'flat';
  return pct > 0 === higherIsBetter ? 'up' : 'down';
}

/** Ancho (0–100) de una barra relativa al máximo; mínimo visible de 2% si hay valor. */
export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(2, Math.round((value / max) * 100));
}

/** Margen: "S/ 1,200.00 (32.5%)". */
export function profitText(profitCents: number, marginPct: number | null): string {
  return marginPct === null ? formatPEN(profitCents) : `${formatPEN(profitCents)} (${marginPct}%)`;
}

/** Etiqueta corta de un bucket del gráfico: 'YYYY-MM-DD' → 'DD/MM'; mes 'YYYY-MM-01' → 'MM/YYYY'. */
export function bucketLabel(bucket: string, granularity: 'day' | 'week' | 'month'): string {
  const [y, m, d] = bucket.split('-');
  if (!y || !m || !d) return bucket;
  return granularity === 'month' ? `${m}/${y}` : `${d}/${m}`;
}
