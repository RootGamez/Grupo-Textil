import { Plus, Trash2 } from 'lucide-react';
import type { StockRow } from '@fa/shared';
import { Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { NumberField } from '../ui/NumberField';

/** Fila de una operación de stock: qué variante y cuántas unidades (o cuántas contadas). */
export interface QtyRow {
  key: number;
  variantId: number | null;
  quantity: number | null;
}

let rowKey = 1;
export const newQtyRow = (): QtyRow => ({ key: rowKey++, variantId: null, quantity: null });

export const variantOptionLabel = (row: Pick<StockRow, 'productName' | 'variantLabel'>): string =>
  row.variantLabel ? `${row.productName} · ${row.variantLabel}` : `${row.productName} · Única`;

interface VariantQtyRowsProps {
  rows: readonly QtyRow[];
  onChange: (rows: QtyRow[]) => void;
  stock: readonly StockRow[];
  quantityLabel: string;
  /** Texto bajo la variante elegida (p. ej. "En sistema: 12"). */
  hint?: (variantId: number) => string;
  /** Permite 0 (conteo físico); en el resto la cantidad mínima es 1. */
  allowZero?: boolean;
}

/** Lista editable de variantes con cantidad. No permite repetir una variante. */
export function VariantQtyRows({ rows, onChange, stock, quantityLabel, hint, allowZero }: VariantQtyRowsProps) {
  const taken = new Set(rows.flatMap((r) => (r.variantId === null ? [] : [r.variantId])));
  const update = (key: number, patch: Partial<QtyRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-end gap-2">
            <Combobox
              label={index === 0 ? 'Producto y talla' : undefined}
              aria-label={`Producto y talla ${index + 1}`}
              value={row.variantId === null ? '' : String(row.variantId)}
              onValueChange={(value) => update(row.key, { variantId: Number(value) })}
              options={stock.map((s) => ({
                value: String(s.variantId),
                label: variantOptionLabel(s),
                disabled: taken.has(s.variantId) && s.variantId !== row.variantId,
              }))}
              placeholder="Buscar producto…"
              searchPlaceholder="Producto, talla o color"
              hint={row.variantId !== null ? hint?.(row.variantId) : undefined}
            />
            <NumberField
              label={index === 0 ? quantityLabel : ''}
              inputMode="numeric"
              min={allowZero ? 0 : 1}
              max={100000}
              value={row.quantity}
              onValueChange={(quantity) => update(row.key, { quantity })}
            />
            <Button variant="danger-outline" size="icon" aria-label={`Quitar fila ${index + 1}`} disabled={rows.length === 1} onClick={() => onChange(rows.filter((r) => r.key !== row.key))}>
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="success-outline" size="sm" className="self-start" onClick={() => onChange([...rows, newQtyRow()])}>
        <Plus aria-hidden="true" />
        Agregar otra
      </Button>
    </div>
  );
}

/** Filas completas listas para enviar (variante y cantidad presentes). */
export function completeRows(rows: readonly QtyRow[]): Array<{ variantId: number; quantity: number }> {
  return rows.flatMap((row) =>
    row.variantId !== null && row.quantity !== null ? [{ variantId: row.variantId, quantity: row.quantity }] : [],
  );
}
