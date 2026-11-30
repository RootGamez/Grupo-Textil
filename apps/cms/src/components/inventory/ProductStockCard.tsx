import { Link } from 'react-router-dom';
import { ArrowLeftRight, ClipboardCheck, ImageOff, MoreVertical, PackagePlus, Pencil, Undo2 } from 'lucide-react';
import { mediaUrl } from '../../lib/format';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Card } from '../ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu';
import { sizeText, variantLevel, type ProductStock, type StockLevel, type VariantStock } from './stockCards';
import type { StockOperation } from './StockOperationDialogs';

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
  negative: 'Stock negativo: corrígelo con un conteo',
};

/** Una talla: etiqueta pequeña arriba y la cantidad grande debajo. El estado se ve por forma y color. */
function SizeChip({ variant }: { variant: VariantStock }) {
  const level = variantLevel(variant);
  return (
    <li
      title={LEVEL_HINT[level] || undefined}
      className={cn('flex min-h-14 flex-col items-center justify-center rounded-md border-2 px-1 py-1 text-center', LEVEL_STYLE[level])}
    >
      <span className="max-w-full truncate text-xs font-bold uppercase leading-none tracking-wider opacity-90">{sizeText(variant)}</span>
      <span className="font-display text-2xl font-extrabold leading-tight tabular-nums">
        {LEVEL_HINT[level] && <span className="sr-only">{LEVEL_HINT[level]}: </span>}
        {variant.qty}
      </span>
    </li>
  );
}

interface ProductStockCardProps {
  product: ProductStock;
  /** Owner/admin: muestra Editar, Existencias y el menú de operaciones. */
  canManage: boolean;
  onAddStock: (product: ProductStock) => void;
  onOperation: (operation: StockOperation, product: ProductStock) => void;
}

const MENU: Array<{ value: StockOperation; label: string; icon: typeof PackagePlus }> = [
  { value: 'transfer', label: 'Trasladar a otro puesto', icon: ArrowLeftRight },
  { value: 'adjustment', label: 'Contar (ajuste)', icon: ClipboardCheck },
  { value: 'return', label: 'Registrar devolución', icon: Undo2 },
];

/** Tarjeta de un producto: foto, total, cantidad por talla y acciones a la vista. */
export function ProductStockCard({ product, canManage, onAddStock, onOperation }: ProductStockCardProps) {
  const multiColor = product.colors.length > 1 || (product.colors[0]?.color ?? '') !== '';
  return (
    <Card className={cn('h-full gap-3 p-3', product.negativeCount > 0 && 'border-destructive')}>
      <div className="flex items-center gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {product.coverImageKey ? (
            <img src={mediaUrl(product.coverImageKey)} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <ImageOff className="size-5 text-text-muted" aria-label="Sin foto" />
          )}
        </div>
        <h3 className="line-clamp-2 min-w-0 flex-1 font-display text-lg font-bold uppercase leading-tight tracking-wide text-ink">{product.name}</h3>
        <p className="shrink-0 text-right leading-none">
          <span className={cn('font-display text-3xl font-extrabold tabular-nums', product.total < 0 ? 'text-destructive' : 'text-navy')}>{product.total}</span>
          <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">en total</span>
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-2">
        {product.colors.map((group) => (
          <section key={group.color || 'sin-color'} aria-label={group.color || 'Tallas'} className="flex flex-col gap-1.5">
            {multiColor && (
              <p className="flex items-baseline justify-between text-sm font-semibold text-ink">
                <span>{group.color || 'Sin color'}</span>
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">{group.total} u.</span>
              </p>
            )}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1.5">
              {group.variants.map((variant) => (
                <SizeChip key={variant.variantId} variant={variant} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {canManage && (
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="px-3">
            <Link to={`/catalogo/productos/${product.productId}`} aria-label={`Editar ${product.name}`}>
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          </Button>
          <Button variant="success" size="sm" className="min-w-0 flex-1 px-3" onClick={() => onAddStock(product)}>
            <PackagePlus aria-hidden="true" />
            Existencias
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Más acciones de ${product.name}`}>
                <MoreVertical aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {MENU.map(({ value, label, icon: Icon }) => (
                <DropdownMenuItem key={value} className="min-h-11" onSelect={() => onOperation(value, product)}>
                  <Icon aria-hidden="true" />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </Card>
  );
}
