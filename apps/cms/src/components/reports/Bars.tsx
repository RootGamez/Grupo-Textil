import { formatPEN, type TimeseriesReport } from '@fa/shared';
import { barPercent, bucketLabel } from '../../lib/ops/reportView';
import { cn } from '../../lib/utils';
import { Stitched } from '../ops/Stitched';

export interface BarRow {
  key: string;
  label: string;
  /** Valor que dibuja la barra. */
  value: number;
  /** Texto a la derecha (por defecto, el valor en soles). */
  display?: string;
  hint?: string;
}

/** Lista de barras horizontales hechas con CSS (sin librerías de gráficos). */
export function RankedBars({ rows, empty = 'Sin datos en este período.' }: { rows: BarRow[]; empty?: string }) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  if (rows.length === 0) return <p className="text-sm text-text-muted">{empty}</p>;
  return (
    <ul className="grid gap-2.5">
      {rows.map((row) => (
        <li key={row.key} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{row.label}</span>
            <span className="shrink-0 font-display text-base font-extrabold tabular-nums text-[#0a6aa8]">{row.display ?? formatPEN(row.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#e6ebef]" aria-hidden="true">
            <div className="h-full rounded-full bg-[#1279bb]" style={{ width: `${barPercent(row.value, max)}%` }} />
          </div>
          {row.hint && <p className="text-xs text-text-muted">{row.hint}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Ingresos y gastos por día/semana/mes: columnas dobles (celeste lleno = ingresos, rayado = gastos). */
export function TimeseriesBars({ report }: { report: TimeseriesReport }) {
  const max = Math.max(0, ...report.points.flatMap((point) => [point.incomeCents, point.expensesCents]));
  if (report.points.length === 0) return <p className="text-sm text-text-muted">Sin datos en este período.</p>;
  // Barras y fechas comparten UN contenedor con scroll horizontal: en el celular
  // 30 días no entran y, con el scroll solo en las barras, las fechas quedaban
  // cortadas y desalineadas. `w-max min-w-full`: crece con los puntos, o llena.
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="w-max min-w-full">
          <div className="flex h-40 items-end gap-1" role="img" aria-label="Ingresos y gastos en el tiempo">
            {report.points.map((point) => (
              <div key={point.bucket} className="flex h-full min-w-5 flex-1 flex-col justify-end" title={`${bucketLabel(point.bucket, report.granularity)}: ingresos ${formatPEN(point.incomeCents)}, gastos ${formatPEN(point.expensesCents)}`}>
                <div className="flex flex-1 items-end gap-0.5">
                  <div className="w-1/2 rounded-t bg-[#1279bb]" style={{ height: `${barPercent(point.incomeCents, max)}%` }} />
                  <div className="w-1/2 rounded-t border border-[#08507f] bg-[repeating-linear-gradient(45deg,#cfeafb_0_3px,#fff_3px_6px)]" style={{ height: `${barPercent(point.expensesCents, max)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1 text-[10px] text-text-muted" aria-hidden="true">
            {report.points.map((point, index) => (
              <span key={point.bucket} className={cn('flex min-w-5 flex-1 whitespace-nowrap', index === 0 ? 'justify-start' : 'justify-center')}>
                {index % Math.ceil(report.points.length / 8) === 0 ? bucketLabel(point.bucket, report.granularity) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 flex gap-4 text-xs text-text-muted">
        <span className="flex items-center gap-1"><span className="inline-block size-3 rounded-sm bg-[#1279bb]" /> Ingresos</span>
        <span className="flex items-center gap-1"><span className="inline-block size-3 rounded-sm border border-[#08507f] bg-[repeating-linear-gradient(45deg,#cfeafb_0_2px,#fff_2px_4px)]" /> Gastos</span>
      </p>
    </div>
  );
}

/** Tarjeta con título para envolver un reporte. */
export function ReportCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Stitched className="grid content-start gap-3 p-4">
      <h2 className="font-display text-base font-extrabold uppercase tracking-[0.08em] text-[#0a6aa8]">{title}</h2>
      {children}
    </Stitched>
  );
}
