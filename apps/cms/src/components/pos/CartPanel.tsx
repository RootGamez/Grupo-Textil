import { ClipboardList, Wallet } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import { usePosCartStore } from '../../lib/ops/cartStore';
import { cartBlockers, cartTotals, type PricedCartLine } from '../../lib/posCartPricing';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Stitched } from '../ops/Stitched';
import { CartLineRow } from './CartLineRow';
import { CustomerPicker } from './CustomerPicker';

interface CartPanelProps {
  rows: PricedCartLine[];
  maxDiscountBp: number | null;
  onCharge: () => void;
  onOrder: () => void;
}

function Totals({ rows }: { rows: PricedCartLine[] }) {
  const totals = cartTotals(rows);
  return (
    <div className="grid gap-1 text-sm">
      {totals.discountCents !== 0 && (
        <>
          <div className="flex justify-between text-text-muted">
            <span>Precio de lista</span>
            <span className="tabular-nums">{formatPEN(totals.listTotalCents)}</span>
          </div>
          <div className="flex justify-between font-semibold text-[#08507f]">
            <span>{totals.discountCents > 0 ? 'Descuento (regateo)' : 'Sobre la lista'}</span>
            <span className="tabular-nums">
              {totals.discountCents > 0 ? '-' : '+'}
              {formatPEN(Math.abs(totals.discountCents))}
            </span>
          </div>
        </>
      )}
      <div className="flex items-baseline justify-between">
        <span className="font-display text-lg font-extrabold uppercase text-[#0a6aa8]">Total</span>
        <span className="font-display text-4xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(totals.totalCents)}</span>
      </div>
    </div>
  );
}

/** Ticket: líneas con precio de lista y precio REAL editable, cliente y cobro. */
export function CartPanel({ rows, maxDiscountBp, onCharge, onOrder }: CartPanelProps) {
  const { customer, setCustomer, setQty, setPrice, remove, clear } = usePosCartStore();
  const blockers = cartBlockers(rows);
  const ready = blockers.length === 0;

  return (
    <Stitched className="grid content-start gap-4 p-4" aria-label="Ticket">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold uppercase text-[#0a6aa8]">Ticket</h2>
        {rows.length > 0 && (
          <Button variant="danger-outline" size="sm" onClick={clear}>
            Vaciar
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Ticket vacío" description="Toca un producto o servicio para agregarlo." />
      ) : (
        <ul>
          {rows.map((row) => (
            <CartLineRow key={row.line.key} row={row} maxDiscountBp={maxDiscountBp} onQuantity={setQty} onPrice={setPrice} onRemove={remove} />
          ))}
        </ul>
      )}
      <CustomerPicker customer={customer} onChange={setCustomer} />
      <Totals rows={rows} />
      {!ready && rows.length > 0 && <p role="status" className="text-sm font-semibold text-[#08507f]">{blockers[0]}</p>}
      <div className="grid gap-2">
        <Button variant="success" size="lg" disabled={!ready} onClick={onCharge} className="min-h-16 w-full text-xl">
          <Wallet aria-hidden="true" /> Cobrar
        </Button>
        <Button size="lg" variant="outline" disabled={!ready} onClick={onOrder} className="w-full">
          <ClipboardList aria-hidden="true" /> Convertir en pedido
        </Button>
      </div>
    </Stitched>
  );
}
