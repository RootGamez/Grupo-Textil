import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatPEN, variantLabel } from '@fa/shared';
import type { PosProduct } from '../../lib/ops/types';
import type { NewCartLine } from '../../lib/posCart';
import { colorsFor, findVariant, listPriceFor, nextTierHint, sizesOf, stockState } from '../../lib/posCatalog';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { Chip, QtyStepper } from '../ops/shared';

interface ProductPickerProps {
  product: PosProduct | null;
  /** Unidades de este producto que ya están en el ticket (suman para la escala). */
  unitsInCart: number;
  onAdd: (line: NewCartLine) => void;
  onClose: () => void;
}

const STOCK_TEXT = {
  ok: (qty: number) => `${qty} en stock`,
  low: (qty: number) => `Quedan ${qty}`,
  zero: () => 'Sin stock cargado',
  negative: (qty: number) => `Stock negativo (${qty})`,
} as const;

function StockNote({ quantity }: { quantity: number }) {
  const state = stockState(quantity);
  const warn = state === 'zero' || state === 'negative';
  return (
    <p className={warn ? 'flex items-center gap-1.5 text-sm font-semibold text-[#08507f]' : 'text-sm text-text-muted'}>
      {warn && <AlertTriangle className="size-4" aria-hidden="true" />}
      {STOCK_TEXT[state](quantity)}
      {warn && ' · igual puedes vender'}
    </p>
  );
}

function PickerBody({ product, unitsInCart, onAdd, onClose }: Omit<ProductPickerProps, 'product'> & { product: PosProduct }) {
  const sizes = sizesOf(product);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0]! : null);
  const colors = colorsFor(product, size);
  const [color, setColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const effectiveColor = color ?? (size !== null && colors.length === 1 ? colors[0]! : null);
  const variant = size !== null && effectiveColor !== null ? findVariant(product, size, effectiveColor) : undefined;
  const totalQty = unitsInCart + quantity;
  const unit = listPriceFor(product.tiers, totalQty);
  const upsell = nextTierHint(product.tiers, totalQty);

  function add() {
    if (!variant) return;
    onAdd({ kind: 'product', productId: product.id, variantId: variant.id, name: product.name, variantLabel: variantLabel(variant), quantity });
    onClose();
  }

  return (
    <>
      <DialogTitle>{product.name}</DialogTitle>
      <DialogDescription>{product.categoryName || 'Elige talla y color'}</DialogDescription>
      {sizes.length > 1 && (
        <section aria-label="Talla" className="flex flex-wrap gap-2">
          {sizes.map((value) => (
            <Chip key={value} selected={size === value} onClick={() => { setSize(value); setColor(null); }}>
              {value || 'Única'}
            </Chip>
          ))}
        </section>
      )}
      {size !== null && colors.length > 1 && (
        <section aria-label="Color" className="flex flex-wrap gap-2">
          {colors.map((value) => {
            const candidate = findVariant(product, size, value);
            return (
              <Chip key={value} selected={effectiveColor === value} onClick={() => setColor(value)}>
                {value || 'Único'}
                {candidate && <span className="ml-1.5 text-xs font-semibold opacity-70">{candidate.quantity}</span>}
              </Chip>
            );
          })}
        </section>
      )}
      {variant && <StockNote quantity={variant.quantity} />}
      <div className="flex items-center justify-between gap-3">
        <QtyStepper value={quantity} onChange={setQuantity} label="Cantidad" />
        <div className="text-right">
          <p className="font-display text-2xl font-extrabold tabular-nums text-[#0a6aa8]">{unit === null ? 'A consultar' : formatPEN(unit * quantity)}</p>
          {unit !== null && <p className="text-xs text-text-muted">{formatPEN(unit)} c/u</p>}
        </div>
      </div>
      {upsell && (
        <p className="rounded-lg border-2 border-dashed border-[#0a6aa8]/45 bg-white px-3 py-2 text-sm font-semibold text-[#08507f]">
          Con {upsell.minQty} unidades cada una baja a {formatPEN(upsell.unitPriceCents)}.
        </p>
      )}
      <Button variant="success" size="lg" disabled={!variant} onClick={add} className="w-full">
        {variant ? 'Agregar al ticket' : 'Elige talla y color'}
      </Button>
    </>
  );
}

/** Elegir talla/color de un producto, ver stock y cantidad. Negativo permitido (con aviso). */
export function ProductPicker({ product, ...rest }: ProductPickerProps) {
  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && rest.onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {product && <PickerBody key={product.id} product={product} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}
