import { Trash2 } from 'lucide-react';
import { discountPercent, formatPEN } from '@fa/shared';
import { lineLabel } from '../../lib/posCart';
import { minimumMessage, type PricedCartLine } from '../../lib/posCartPricing';
import { QtyStepper } from '../ops/shared';
import { SolesField } from '../ops/SolesField';

interface CartLineRowProps {
  row: PricedCartLine;
  /** Tope de regateo del vendedor (puntos básicos); null = sin tope. */
  maxDiscountBp: number | null;
  onQuantity: (key: string, quantity: number) => void;
  onPrice: (key: string, cents: number | null) => void;
  onRemove: (key: string) => void;
}

/** Texto del regateo: "Lista S/ 25.00 · -8% (S/ 4.00 menos)". */
function DiscountNote({ row }: { row: PricedCartLine }) {
  if (row.listUnitCents === null || row.unitCents === null) return null;
  if (row.listUnitCents === row.unitCents) return <span className="text-text-muted">Precio de lista</span>;
  const pct = discountPercent(row.listUnitCents, row.unitCents);
  const lower = row.discountCents > 0;
  return (
    <span className={lower ? 'font-semibold text-[#08507f]' : 'font-semibold text-[#1279bb]'}>
      Lista <s>{formatPEN(row.listUnitCents)}</s>
      {pct !== null && ` · ${pct > 0 ? '-' : '+'}${Math.abs(pct)}%`}
    </span>
  );
}

export function CartLineRow({ row, maxDiscountBp, onQuantity, onPrice, onRemove }: CartLineRowProps) {
  const { line } = row;
  const minimum = minimumMessage(row, maxDiscountBp);
  return (
    <li className="grid gap-3 border-b-2 border-dashed border-[#0a6aa8]/20 py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-extrabold uppercase leading-tight text-[#0a6aa8]">{lineLabel(line)}</p>
          {line.kind === 'service' && line.options.length > 0 && (
            <p className="text-sm text-text-muted">{line.options.map((option) => option.label).join(' · ')}</p>
          )}
          {row.missing && <p className="text-sm font-semibold text-[#c13526]">Ya no está disponible en este puesto</p>}
        </div>
        <button
          type="button"
          aria-label={`Quitar ${lineLabel(line)}`}
          onClick={() => onRemove(line.key)}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#c13526] hover:bg-[#c13526]/10"
        >
          <Trash2 className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <QtyStepper value={line.quantity} onChange={(value) => onQuantity(line.key, value)} label={`Cantidad de ${lineLabel(line)}`} />
        <SolesField
          label="Precio cobrado c/u"
          className="w-40"
          valueCents={row.unitCents}
          placeholder={row.listUnitCents === null ? 'Pon precio' : '0.00'}
          onChange={(cents) => onPrice(line.key, cents)}
        />
      </div>
      {minimum && (
        <p role="alert" className="rounded-md border border-[#c13526]/40 bg-[#c13526]/10 px-2.5 py-1.5 text-sm font-semibold text-[#c13526]">
          {minimum}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <DiscountNote row={row} />
        <span className="font-display text-xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(row.lineTotalCents)}</span>
      </div>
      {row.upsell && (
        <p className="rounded-md border-2 border-dashed border-[#0a6aa8]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#08507f]">
          Lleva {row.upsell.minQty} en total y baja a {formatPEN(row.upsell.unitPriceCents)} c/u.
        </p>
      )}
    </li>
  );
}
