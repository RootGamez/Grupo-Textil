import type { CSSProperties } from 'react';
import type { Location, StockRow } from '@fa/shared';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

interface StockTableProps {
  rows: readonly StockRow[];
  /** Puestos a mostrar como columnas (uno solo = vista de un puesto). */
  locations: readonly Location[];
}

/** Cantidad con el negativo bien visible: un stock negativo se corrige con un ajuste por conteo. */
function Quantity({ value }: { value: number }) {
  if (value < 0) {
    return (
      <span className="inline-flex items-center rounded-sm bg-sky-soft px-2 py-0.5 font-bold tabular-nums text-destructive" title="Stock negativo: corrígelo con un ajuste por conteo">
        <span className="sr-only">Negativo: </span>
        {value}
      </span>
    );
  }
  return <span className={cn('font-semibold tabular-nums', value === 0 ? 'text-text-muted' : 'text-ink')}>{value}</span>;
}

/** Variantes agrupadas por producto. En el celular cada puesto va como etiqueta; en pantalla grande, como columna. */
export function StockTable({ rows, locations }: StockTableProps) {
  const groups = new Map<number, { name: string; rows: StockRow[] }>();
  for (const row of rows) {
    const group = groups.get(row.productId) ?? { name: row.productName, rows: [] };
    group.rows.push(row);
    groups.set(row.productId, group);
  }
  const single = locations.length === 1;
  const columns: CSSProperties = { gridTemplateColumns: `minmax(0, 1fr) repeat(${locations.length + 1}, 5.5rem)` };
  const quantityIn = (row: StockRow, location: Location) => row.byLocation[location.id] ?? 0;
  const totalOf = (row: StockRow) => locations.reduce((sum, l) => sum + quantityIn(row, l), 0);

  return (
    <ul className="flex flex-col gap-3">
      {[...groups.entries()].map(([productId, group]) => {
        const negatives = group.rows.filter((r) => locations.some((l) => quantityIn(r, l) < 0)).length;
        return (
          <li key={productId}>
            <Card className="gap-2 p-4">
              <h3 className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                {group.name}
                {negatives > 0 && <Badge variant="danger">{negatives} en negativo</Badge>}
              </h3>
              {!single && (
                <div className="hidden gap-2 text-xs font-bold uppercase tracking-wider text-text-muted md:grid" style={columns}>
                  <span>Variante</span>
                  {locations.map((l) => (
                    <span key={l.id} className="text-right">{l.name}</span>
                  ))}
                  <span className="text-right">Total</span>
                </div>
              )}
              <ul className="flex flex-col divide-y divide-border">
                {group.rows.map((row) => (
                  <li
                    key={row.variantId}
                    className={cn('flex flex-col gap-1 py-2 md:grid md:items-center md:gap-2', locations.some((l) => quantityIn(row, l) < 0) && 'rounded-sm bg-sky-soft/50')}
                    style={single ? undefined : columns}
                  >
                    <span className="text-ink">
                      {row.variantLabel || 'Única'}
                      {row.sku && <span className="ml-2 text-xs text-text-muted">{row.sku}</span>}
                    </span>
                    {single ? (
                      <span className="text-lg"><Quantity value={quantityIn(row, locations[0]!)} /></span>
                    ) : (
                      <>
                        {locations.map((l) => (
                          <span key={l.id} className="flex items-center justify-between gap-2 md:justify-end">
                            <span className="text-sm text-text-muted md:hidden">{l.name}</span>
                            <Quantity value={quantityIn(row, l)} />
                          </span>
                        ))}
                        <span className="flex items-center justify-between gap-2 md:justify-end">
                          <span className="text-sm text-text-muted md:hidden">Total</span>
                          <Quantity value={totalOf(row)} />
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
