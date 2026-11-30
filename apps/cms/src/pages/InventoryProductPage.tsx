import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftRight, ClipboardCheck, MoreVertical, PackagePlus, Pencil, Undo2 } from 'lucide-react';
import { useStockScope } from '../hooks/useStockScope';
import { AddStockDialog } from '../components/inventory/AddStockDialog';
import { MovementsList } from '../components/inventory/MovementsList';
import { SizeTile } from '../components/inventory/SizeTile';
import { StockLevelBadge } from '../components/inventory/StockLevelBadge';
import { StockOperationDialog, type StockOperation } from '../components/inventory/StockOperationDialogs';
import { findProduct, groupStockByProduct, productLevel, qtyIn, sizeText } from '../components/inventory/stockCards';
import { Button } from '../components/ui/Button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/DropdownMenu';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { Select } from '../components/ui/Select';
import { TableSkeleton } from '../components/ui/Skeleton';
import { cn } from '../lib/utils';

/** Valor del selector de talla que no filtra por variante. */
const ALL_SIZES = 'all';

const BACK = { to: '/inventario', label: 'Inventario' };

const MORE_OPERATIONS: Array<{ value: StockOperation; label: string; icon: typeof PackagePlus }> = [
  { value: 'transfer', label: 'Trasladar a otro puesto', icon: ArrowLeftRight },
  { value: 'return', label: 'Registrar devolución', icon: Undo2 },
];

/**
 * Detalle de un producto en el inventario: total, cantidad por talla (y color), acciones de existencias y
 * conteo con el producto ya elegido, y el historial de movimientos del producto (filtrable por talla).
 */
export default function InventoryProductPage() {
  const { productId } = useParams();
  const id = Number(productId);
  const [locationFilter, setLocationFilter] = useState('');
  const { isSeller, locations, activeLocations, selectedId, visibleIds, data: stock, loading, error, refetch } = useStockScope(locationFilter);
  const [adding, setAdding] = useState(false);
  const [operation, setOperation] = useState<StockOperation | null>(null);
  const [movementVariant, setMovementVariant] = useState(ALL_SIZES);

  const product = useMemo(() => findProduct(groupStockByProduct(stock ?? [], visibleIds), id), [stock, visibleIds, id]);

  if (loading && !stock) return <TableSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (!product || !stock) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Producto no encontrado" backTo={BACK} />
        <EmptyState title="No hay inventario de este producto" description="Puede que no exista o que no tengas acceso a él." />
      </div>
    );
  }

  const level = productLevel(product);
  const multiColor = product.colors.length > 1 || (product.colors[0]?.color ?? '') !== '';
  const variantIds = product.variants.map((v) => v.variantId);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={product.name}
        backTo={BACK}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>
              <strong className={cn('font-display text-2xl tabular-nums', product.total < 0 ? 'text-destructive' : 'text-navy')}>{product.total}</strong> en total
            </span>
            <StockLevelBadge level={level} />
          </span>
        }
        actions={
          !isSeller && (
            <>
              <Button variant="success" onClick={() => setAdding(true)}>
                <PackagePlus aria-hidden="true" />
                Agregar existencias
              </Button>
              <Button variant="outline" onClick={() => setOperation('adjustment')}>
                <ClipboardCheck aria-hidden="true" />
                Contar
              </Button>
              <Button asChild variant="outline" size="icon">
                <Link to={`/catalogo/productos/${product.productId}`} aria-label={`Editar ${product.name}`}>
                  <Pencil aria-hidden="true" />
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label={`Más acciones de ${product.name}`}>
                    <MoreVertical aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {MORE_OPERATIONS.map(({ value, label, icon: Icon }) => (
                    <DropdownMenuItem key={value} className="min-h-11" onSelect={() => setOperation(value)}>
                      <Icon aria-hidden="true" />
                      {label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )
        }
      />

      {!isSeller && activeLocations.length > 1 && (
        <Select
          aria-label="Puesto"
          value={locationFilter}
          onValueChange={setLocationFilter}
          options={[{ value: '', label: 'Todos los puestos' }, ...activeLocations.map((l) => ({ value: String(l.id), label: l.name }))]}
          className="sm:max-w-64"
        />
      )}

      <section aria-labelledby="sizes-title" className="flex flex-col gap-4">
        <h2 id="sizes-title" className="title-cond text-2xl">
          Existencias por talla
        </h2>
        {product.colors.map((group) => (
          <div key={group.color || 'sin-color'} className="flex flex-col gap-2">
            {multiColor && (
              <p className="flex items-baseline justify-between text-sm font-semibold text-ink">
                <span>{group.color || 'Sin color'}</span>
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">{group.total} u.</span>
              </p>
            )}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
              {group.variants.map((variant) => (
                <SizeTile key={variant.variantId} variant={variant} />
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section aria-labelledby="movements-title" className="flex flex-col gap-3">
        <h2 id="movements-title" className="title-cond text-2xl">
          Movimientos
        </h2>
        {product.variants.length > 1 && (
          <Select
            label="Talla"
            value={movementVariant}
            onValueChange={setMovementVariant}
            options={[{ value: ALL_SIZES, label: 'Todas las tallas' }].concat(product.variants.map((v) => ({ value: String(v.variantId), label: sizeText(v, multiColor) })))}
            className="sm:max-w-64"
          />
        )}
        <MovementsList
          key={movementVariant}
          locationId={selectedId}
          productId={id}
          variantId={movementVariant === ALL_SIZES ? undefined : Number(movementVariant)}
        />
      </section>

      {adding && (
        <AddStockDialog
          product={product}
          locations={locations}
          defaultLocationId={selectedId ?? null}
          currentQty={(variantId, locationId) => {
            const row = stock.find((s) => s.variantId === variantId);
            return row ? qtyIn(row, [locationId]) : 0;
          }}
          onClose={() => setAdding(false)}
          onDone={refetch}
        />
      )}

      {operation && (
        <StockOperationDialog
          key={operation}
          operation={operation}
          stock={stock}
          locations={locations}
          defaultLocationId={selectedId ?? null}
          initialVariantIds={variantIds}
          onClose={() => setOperation(null)}
          onDone={refetch}
        />
      )}
    </div>
  );
}
