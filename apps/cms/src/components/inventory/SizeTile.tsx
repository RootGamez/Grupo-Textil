import { cn } from '../../lib/utils';
import { sizeText, variantLevel, type StockLevel, type VariantStock } from './stockCards';

const LEVEL_STYLE: Record<StockLevel, string> = {
  ok: 'border-input bg-white text-ink',
  low: 'border-navy bg-warning-bg text-warning-fg',
  zero: 'border-dashed border-input bg-transparent text-text-muted',
  negative: 'border-destructive bg-destructive text-destructive-foreground',
};

const LEVEL_HINT: Record<StockLevel, string> = {
  ok: '',
  low: 'Poco stock',
  zero: 'Agotado',
  negative: 'En negativo',
};

/** Una talla: etiqueta arriba, cantidad grande debajo y, si aplica, el estado en texto (no solo color). */
export function SizeTile({ variant }: { variant: VariantStock }) {
  const level = variantLevel(variant);
  return (
    <li className={cn('flex min-h-24 flex-col items-center justify-center gap-0.5 rounded-lg border-2 px-2 py-2 text-center', LEVEL_STYLE[level])}>
      <span className="max-w-full truncate text-sm font-bold uppercase leading-none tracking-wider">{sizeText(variant)}</span>
      <span className="font-display text-5xl font-extrabold leading-none tabular-nums">{variant.qty}</span>
      <span className="min-h-4 text-xs font-semibold uppercase leading-4 tracking-wide">{LEVEL_HINT[level]}</span>
    </li>
  );
}
