import { Link } from 'react-router-dom';
import { ChevronRight, ImageOff } from 'lucide-react';
import { mediaUrl } from '../../lib/format';
import { cn } from '../../lib/utils';
import { Card } from '../ui/card';
import { StockLevelBadge } from './StockLevelBadge';
import { productLevel, type ProductStock } from './stockCards';

/** Ruta de la ficha de inventario de un producto. */
export const inventoryDetailPath = (productId: number): string => `/inventario/${productId}`;

/** Tarjeta de la lista: foto, nombre y total de existencias. Toda ella es un enlace al detalle. */
export function ProductStockCard({ product }: { product: ProductStock }) {
  const level = productLevel(product);
  return (
    <Link
      to={inventoryDetailPath(product.productId)}
      className="group block h-full rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
    >
      <Card
        className={cn(
          'h-full flex-row items-center gap-3 p-3 transition-colors group-hover:border-navy group-active:translate-y-px',
          level === 'negative' && 'border-destructive',
        )}
      >
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {product.coverImageKey ? (
            <img src={mediaUrl(product.coverImageKey)} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <ImageOff className="size-5 text-text-muted" aria-label="Sin foto" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <h3 className="line-clamp-2 font-display text-lg font-bold uppercase leading-tight tracking-wide text-ink">{product.name}</h3>
          <StockLevelBadge level={level} />
        </div>
        <p className="shrink-0 text-right leading-none">
          <span className={cn('font-display text-4xl font-extrabold tabular-nums', product.total < 0 ? 'text-destructive' : 'text-navy')}>{product.total}</span>
          <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">en total</span>
        </p>
        <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden="true" />
      </Card>
    </Link>
  );
}
