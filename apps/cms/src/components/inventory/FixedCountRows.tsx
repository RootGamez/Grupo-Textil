import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { countDiff, formatDiff, type CountGroup } from './countRows';

const MAX_COUNT = 100000;

interface FixedCountRowsProps {
  groups: readonly CountGroup[];
  counts: Readonly<Record<number, number | null>>;
  onCountChange: (variantId: number, value: number | null) => void;
}

const stepButton =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-border bg-white text-navy transition-colors duration-150 hover:bg-info-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy active:scale-[0.96] disabled:opacity-40';

/** Lista fija de tallas por color para contar un producto: sin selects ni borrar; lo vacío no se ajusta. */
export function FixedCountRows({ groups, counts, onCountChange }: FixedCountRowsProps) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <section key={group.color || 'sin-color'} aria-label={group.color || 'Sin color'} className="flex flex-col gap-2">
          {group.color && <h3 className="title-cond text-lg text-navy">{group.color}</h3>}
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {group.rows.map((row) => {
              const counted = counts[row.variantId] ?? null;
              const diff = countDiff(counted, row.systemQty);
              const label = `${group.color ? `${group.color} ` : ''}${row.size}`;
              return (
                <li key={row.variantId} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-2xl font-bold leading-none text-navy">{row.size}</p>
                    <p className="mt-1 text-sm text-text-muted tabular-nums">En sistema: {row.systemQty}</p>
                  </div>
                  <span
                    aria-live="polite"
                    className={cn(
                      'w-9 text-right text-sm font-bold tabular-nums',
                      diff === null || diff === 0 ? 'text-text-muted' : diff > 0 ? 'text-success' : 'text-destructive',
                    )}
                  >
                    {diff === null ? '' : formatDiff(diff)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className={stepButton}
                      aria-label={`Restar uno a ${label}`}
                      disabled={counted !== null && counted <= 0}
                      onClick={() => onCountChange(row.variantId, counted === null ? Math.max(row.systemQty - 1, 0) : Math.max(counted - 1, 0))}
                    >
                      <Minus aria-hidden="true" className="size-4" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Contado ${label}`}
                      placeholder="—"
                      value={counted === null ? '' : String(counted)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') return onCountChange(row.variantId, null);
                        if (/^\d+$/.test(raw)) onCountChange(row.variantId, Math.min(Number(raw), MAX_COUNT));
                      }}
                      className="h-11 w-16 rounded-md border-2 border-border bg-white text-center text-lg font-bold tabular-nums text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
                    />
                    <button
                      type="button"
                      className={stepButton}
                      aria-label={`Sumar uno a ${label}`}
                      disabled={counted !== null && counted >= MAX_COUNT}
                      onClick={() => onCountChange(row.variantId, counted === null ? row.systemQty + 1 : Math.min(counted + 1, MAX_COUNT))}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
