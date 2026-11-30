import { Link } from 'react-router-dom';
import { ImageOff, Plus, Search } from 'lucide-react';
import { formatPEN, type Category, type ProductCard } from '@fa/shared';
import { mediaUrl } from '../../lib/format';
import { Badge } from '../ui/badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Input } from '../ui/Input';
import { PageHeader } from '../ui/PageHeader';
import { Select } from '../ui/Select';
import { TableSkeleton } from '../ui/Skeleton';

/** Lo que el listado necesita de un producto o servicio (ambas tarjetas lo cumplen). */
export type CatalogListItem = Pick<
  ProductCard,
  'id' | 'name' | 'categoryId' | 'isActive' | 'isFeatured' | 'showPriceOnWeb' | 'coverImageKey' | 'fromPriceCents'
>;

export interface CatalogFilters {
  search: string;
  categoryId: string;
  active: '' | '1' | '0';
}

interface CatalogListProps {
  title: string;
  description: string;
  /** Base de la ruta de edición (`/catalogo/productos`). */
  basePath: string;
  newLabel: string;
  itemLabelPlural: string;
  items: readonly CatalogListItem[] | undefined;
  categories: readonly Category[];
  filters: CatalogFilters;
  onFiltersChange: (filters: CatalogFilters) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const ACTIVE_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: '1', label: 'Activos' },
  { value: '0', label: 'Inactivos' },
];

/** Listado compartido de productos y servicios: buscador, filtros y tarjetas con portada y precio "desde". */
export function CatalogList(props: CatalogListProps) {
  const { items, categories, filters, onFiltersChange, loading, error, basePath } = props;
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const patch = (partial: Partial<CatalogFilters>) => onFiltersChange({ ...filters, ...partial });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={props.title}
        description={props.description}
        actions={
          <Button asChild variant="success">
            <Link to={`${basePath}/nuevo`}>
              <Plus aria-hidden="true" />
              {props.newLabel}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-[1fr_14rem_10rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <Input
            type="search"
            aria-label={`Buscar ${props.itemLabelPlural}`}
            placeholder={`Buscar ${props.itemLabelPlural}…`}
            className="pl-11"
            value={filters.search}
            onChange={(e) => patch({ search: e.target.value })}
          />
        </div>
        <Select
          aria-label="Categoría"
          value={filters.categoryId}
          onValueChange={(categoryId) => patch({ categoryId })}
          options={[{ value: '', label: 'Todas las categorías' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]}
        />
        <Select
          aria-label="Estado"
          value={filters.active}
          onValueChange={(active) => patch({ active: active as CatalogFilters['active'] })}
          options={ACTIVE_OPTIONS}
        />
      </div>

      {loading && !items && <TableSkeleton rows={5} />}
      {error && <ErrorState message={error} onRetry={props.onRetry} />}
      {items && items.length === 0 && (
        <EmptyState
          title={`No hay ${props.itemLabelPlural}`}
          description={filters.search || filters.categoryId || filters.active ? 'Prueba quitando los filtros.' : 'Crea el primero con el botón de arriba.'}
        />
      )}
      {items && items.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={`${basePath}/${item.id}`} className="block rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-d">
                <Card className="h-full flex-row gap-3 p-3 transition-shadow hover:shadow-glow">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                    {item.coverImageKey ? (
                      <img src={mediaUrl(item.coverImageKey)} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <ImageOff className="size-6 text-text-muted" aria-label="Sin foto" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="line-clamp-2 font-semibold leading-tight text-ink">{item.name}</p>
                    <p className="truncate text-sm text-text-muted">{categoryName.get(item.categoryId) ?? 'Sin categoría'}</p>
                    <p className="font-display text-xl font-bold tabular-nums text-navy">
                      {item.fromPriceCents === null ? 'A consultar' : `Desde ${formatPEN(item.fromPriceCents)}`}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {!item.isActive && <Badge variant="danger">Inactivo</Badge>}
                      {item.isFeatured && <Badge variant="info">Destacado</Badge>}
                      {!item.showPriceOnWeb && <Badge variant="muted">Sin precio en web</Badge>}
                    </div>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
