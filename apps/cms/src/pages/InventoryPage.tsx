import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ClipboardCheck, MoreVertical, PackagePlus, Plus, Search, Undo2 } from 'lucide-react';
import { useLocations, useStock } from '../hooks/useCmsData';
import { useSessionStore } from '../store/sessionStore';
import { AddStockDialog } from '../components/inventory/AddStockDialog';
import { MovementsList } from '../components/inventory/MovementsList';
import { ProductStockCard } from '../components/inventory/ProductStockCard';
import { StockOperationDialog, type StockOperation } from '../components/inventory/StockOperationDialogs';
import { filterProducts, groupStockByProduct, qtyIn, type ProductStock } from '../components/inventory/stockCards';
import { variantOptionLabel } from '../components/inventory/VariantQtyRows';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Combobox } from '../components/ui/Combobox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/DropdownMenu';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Select } from '../components/ui/Select';
import { TableSkeleton } from '../components/ui/Skeleton';
import { SwitchField } from '../components/ui/Switch';

const TABS = [
  { value: 'stock', label: 'Stock' },
  { value: 'movements', label: 'Movimientos' },
];

const OPERATIONS: Array<{ value: StockOperation; label: string; icon: typeof PackagePlus }> = [
  { value: 'production', label: 'Ingreso de varios productos', icon: PackagePlus },
  { value: 'transfer', label: 'Traslado entre puestos', icon: ArrowLeftRight },
  { value: 'adjustment', label: 'Conteo (ajuste)', icon: ClipboardCheck },
  { value: 'return', label: 'Devolución de cliente', icon: Undo2 },
];

interface ActiveOperation {
  operation: StockOperation;
  /** Producto desde cuya tarjeta se abrió (precarga sus tallas). */
  product?: ProductStock;
}

/**
 * Inventario en tarjetas: una por producto con la cantidad de cada talla, y las acciones a la vista
 * (Editar, Existencias). Traslado, conteo y devolución quedan en el menú; los movimientos, en su pestaña.
 * Vendedor: solo ve el stock de SU puesto (sin acciones). El stock negativo está permitido y se resalta.
 */
export default function InventoryPage() {
  const user = useSessionStore((s) => s.user);
  const isSeller = user?.role === 'seller';
  const ownLocationId = user?.location?.id;
  const { data: locations = [] } = useLocations();
  const { data: stock, loading, error, refetch } = useStock(isSeller ? ownLocationId : undefined);

  const [tab, setTab] = useState('stock');
  const [locationFilter, setLocationFilter] = useState('');
  const [search, setSearch] = useState('');
  const [onlyNegative, setOnlyNegative] = useState(false);
  const [variantFilter, setVariantFilter] = useState('');
  const [operation, setOperation] = useState<ActiveOperation | null>(null);
  const [addingTo, setAddingTo] = useState<ProductStock | null>(null);

  const activeLocations = locations.filter((l) => l.isActive || (isSeller && l.id === ownLocationId));
  const selectedId = isSeller ? ownLocationId : locationFilter ? Number(locationFilter) : undefined;
  const visible = selectedId === undefined ? activeLocations : activeLocations.filter((l) => l.id === selectedId);
  const visibleIds = useMemo(() => visible.map((l) => l.id), [visible]);

  const products = useMemo(() => groupStockByProduct(stock ?? [], visibleIds), [stock, visibleIds]);
  const cards = useMemo(() => filterProducts(products, stock ?? [], { search, onlyNegative }), [products, stock, search, onlyNegative]);
  const negativeCount = products.filter((p) => p.negativeCount > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Inventario"
        description={isSeller ? `Stock de tu puesto${user?.location ? `: ${user.location.name}` : ''}.` : 'Cuántas prendas hay de cada talla. Cada cambio queda en Movimientos.'}
        actions={
          !isSeller && (
            <>
              <Button variant="success" asChild>
                <Link to="/catalogo/productos/nuevo">
                  <Plus aria-hidden="true" />
                  Nuevo producto
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Más operaciones de stock" disabled={!stock}>
                    <MoreVertical aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {OPERATIONS.map(({ value, label, icon: Icon }) => (
                    <DropdownMenuItem key={value} className="min-h-11" onSelect={() => setOperation({ operation: value })}>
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

      <SegmentedControl aria-label="Vista" value={tab} onValueChange={setTab} options={TABS} />

      {tab === 'stock' ? (
        <>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem_auto] md:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
              <Input type="search" aria-label="Buscar producto" placeholder="Buscar producto, talla o color…" className="pl-11" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {!isSeller && (
              <Select
                aria-label="Puesto"
                value={locationFilter}
                onValueChange={setLocationFilter}
                options={[{ value: '', label: 'Todos los puestos' }, ...activeLocations.map((l) => ({ value: String(l.id), label: l.name }))]}
              />
            )}
            <SwitchField variant="inline" label={`Solo en negativo${negativeCount > 0 ? ` (${negativeCount})` : ''}`} checked={onlyNegative} onCheckedChange={setOnlyNegative} />
          </div>

          {negativeCount > 0 && !onlyNegative && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-destructive" role="status">
              <Badge variant="danger">{negativeCount}</Badge>
              {negativeCount === 1 ? 'producto con tallas en negativo.' : 'productos con tallas en negativo.'} {isSeller ? 'Avisa a tu administrador.' : 'Corrígelo con un conteo (ajuste).'}
            </p>
          )}

          {loading && !stock && <TableSkeleton rows={6} />}
          {error && <ErrorState message={error} onRetry={refetch} />}
          {stock && cards.length === 0 && (
            <EmptyState
              title={onlyNegative ? 'No hay stock negativo' : stock.length === 0 ? 'Aún no hay productos' : 'Sin resultados'}
              description={stock.length === 0 ? 'Crea un producto con “Nuevo producto” y luego añade sus existencias.' : undefined}
            />
          )}
          {cards.length > 0 && (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {cards.map((product) => (
                <li key={product.productId} className="min-w-0">
                  <ProductStockCard
                    product={product}
                    canManage={!isSeller}
                    onAddStock={setAddingTo}
                    onOperation={(op, p) => setOperation({ operation: op, product: p })}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          {!isSeller && (
            <Select
              aria-label="Puesto"
              value={locationFilter}
              onValueChange={setLocationFilter}
              options={[{ value: '', label: 'Todos los puestos' }, ...activeLocations.map((l) => ({ value: String(l.id), label: l.name }))]}
              className="sm:max-w-64"
            />
          )}
          <Combobox
            label="Filtrar por producto"
            value={variantFilter}
            onValueChange={setVariantFilter}
            options={[{ value: '', label: 'Todos los productos' }, ...(stock ?? []).map((s) => ({ value: String(s.variantId), label: variantOptionLabel(s) }))]}
            placeholder="Todos los productos"
            searchPlaceholder="Producto, talla o color"
            className="sm:max-w-md"
          />
          <MovementsList locationId={selectedId} variantId={variantFilter ? Number(variantFilter) : undefined} />
        </>
      )}

      {addingTo && stock && (
        <AddStockDialog
          key={addingTo.productId}
          product={addingTo}
          locations={locations}
          defaultLocationId={selectedId ?? null}
          currentQty={(variantId, locationId) => {
            const row = stock.find((s) => s.variantId === variantId);
            return row ? qtyIn(row, [locationId]) : 0;
          }}
          onClose={() => setAddingTo(null)}
          onDone={refetch}
        />
      )}

      {operation && stock && (
        <StockOperationDialog
          key={`${operation.operation}-${operation.product?.productId ?? 'all'}`}
          operation={operation.operation}
          stock={stock}
          locations={locations}
          defaultLocationId={selectedId ?? null}
          initialVariantIds={operation.operation === 'return' ? undefined : operation.product?.variants.map((v) => v.variantId)}
          onClose={() => setOperation(null)}
          onDone={refetch}
        />
      )}
    </div>
  );
}
