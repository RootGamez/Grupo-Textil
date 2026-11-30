import { useState } from 'react';
import { ArrowLeftRight, ClipboardCheck, PackagePlus, Search, Undo2 } from 'lucide-react';
import type { StockRow } from '@fa/shared';
import { useLocations, useStock } from '../hooks/useCmsData';
import { useSessionStore } from '../store/sessionStore';
import { MovementsList } from '../components/inventory/MovementsList';
import { StockOperationDialog, type StockOperation } from '../components/inventory/StockOperationDialogs';
import { StockTable } from '../components/inventory/StockTable';
import { variantOptionLabel } from '../components/inventory/VariantQtyRows';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Combobox } from '../components/ui/Combobox';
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

/** + existencias = verde; ajuste y devolución = ámbar (delicados); traslado = neutro. */
const OPERATION_VARIANT: Record<StockOperation, 'success-outline' | 'warning-outline' | 'outline'> = {
  production: 'success-outline',
  transfer: 'outline',
  adjustment: 'warning-outline',
  return: 'warning-outline',
};

const OPERATIONS: Array<{ value: StockOperation; label: string; icon: typeof PackagePlus }> = [
  { value: 'production', label: 'Ingreso de producción', icon: PackagePlus },
  { value: 'transfer', label: 'Traslado', icon: ArrowLeftRight },
  { value: 'adjustment', label: 'Conteo (ajuste)', icon: ClipboardCheck },
  { value: 'return', label: 'Devolución', icon: Undo2 },
];

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Inventario. Owner/admin: stock de todos los puestos y las 4 operaciones (producción, traslado,
 * conteo, devolución). Vendedor: solo el stock y los movimientos de SU puesto, sin operaciones.
 * El stock negativo está permitido (vender nunca se bloquea): aquí se resalta para corregirlo.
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
  const [operation, setOperation] = useState<StockOperation | null>(null);

  const activeLocations = locations.filter((l) => l.isActive || (isSeller && l.id === ownLocationId));
  const selectedId = isSeller ? ownLocationId : locationFilter ? Number(locationFilter) : undefined;
  const visible = selectedId === undefined ? activeLocations : activeLocations.filter((l) => l.id === selectedId);

  const rows = (stock ?? []).filter((row: StockRow) => {
    if (search && !normalize(variantOptionLabel(row)).includes(normalize(search.trim()))) return false;
    return !onlyNegative || visible.some((l) => (row.byLocation[l.id] ?? 0) < 0);
  });
  const negativeCount = (stock ?? []).filter((row) => visible.some((l) => (row.byLocation[l.id] ?? 0) < 0)).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Inventario"
        description={isSeller ? `Stock de tu puesto${user?.location ? `: ${user.location.name}` : ''}.` : 'Stock por puesto. Cada cambio queda registrado en los movimientos.'}
      />

      {!isSeller && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Operaciones de stock">
          {OPERATIONS.map(({ value, label, icon: Icon }) => (
            <Button key={value} variant={OPERATION_VARIANT[value]} size="sm" disabled={!stock} onClick={() => setOperation(value)}>
              <Icon aria-hidden="true" />
              {label}
            </Button>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <SegmentedControl aria-label="Vista" value={tab} onValueChange={setTab} options={TABS} />
        {!isSeller && (
          <Select
            aria-label="Puesto"
            value={locationFilter}
            onValueChange={setLocationFilter}
            options={[{ value: '', label: 'Todos los puestos' }, ...activeLocations.map((l) => ({ value: String(l.id), label: l.name }))]}
            className="sm:max-w-64"
          />
        )}
      </div>

      {tab === 'stock' ? (
        <>
          <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
              <Input type="search" aria-label="Buscar producto" placeholder="Buscar producto, talla o color…" className="pl-11" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <SwitchField
              variant="inline"
              label={`Solo en negativo${negativeCount > 0 ? ` (${negativeCount})` : ''}`}
              checked={onlyNegative}
              onCheckedChange={setOnlyNegative}
            />
          </div>
          {negativeCount > 0 && !onlyNegative && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-destructive" role="status">
              <Badge variant="danger">{negativeCount}</Badge>
              variantes con stock negativo. {isSeller ? 'Avisa a tu administrador.' : 'Corrígelas con un conteo (ajuste).'}
            </p>
          )}
          {loading && !stock && <TableSkeleton rows={6} />}
          {error && <ErrorState message={error} onRetry={refetch} />}
          {stock && rows.length === 0 && (
            <EmptyState title={onlyNegative ? 'No hay stock negativo' : 'Sin resultados'} description={stock.length === 0 ? 'Crea productos y registra un ingreso de producción.' : undefined} />
          )}
          {visible.length > 0 && rows.length > 0 && <StockTable rows={rows} locations={visible} />}
        </>
      ) : (
        <>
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

      {operation && stock && (
        <StockOperationDialog
          key={operation}
          operation={operation}
          stock={stock}
          locations={locations}
          defaultLocationId={selectedId ?? null}
          onClose={() => setOperation(null)}
          onDone={refetch}
        />
      )}
    </div>
  );
}
