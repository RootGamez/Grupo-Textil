import { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import type { PosCatalog, PosProduct, PosService } from '../../lib/ops/types';
import { defaultCatalogTab, priceHint, searchItems, stockState } from '../../lib/posCatalog';
import { cn } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { SegmentedControl } from '../ui/SegmentedControl';

type Tab = 'products' | 'services';

interface CatalogPanelProps {
  catalog: PosCatalog;
  kind: 'retail' | 'services' | 'mixed' | undefined;
  onPickProduct: (product: PosProduct) => void;
  onPickService: (service: PosService) => void;
  onCustom: () => void;
}

function priceText(tiers: PosProduct['tiers']): string {
  const hint = priceHint(tiers);
  if (hint.retailCents === null) return 'A consultar';
  const base = formatPEN(hint.retailCents);
  return hint.lowestFromQty && hint.lowestCents !== null ? `${base} · desde ${formatPEN(hint.lowestCents)} x${hint.lowestFromQty}` : base;
}

const ROW =
  'flex min-h-[4.25rem] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-[#0a6aa8]/20 bg-card px-4 py-3 text-left transition-colors hover:border-[#0a6aa8]/60 active:scale-[0.99]';

function StockBadge({ product }: { product: PosProduct }) {
  const total = product.variants.reduce((sum, variant) => sum + variant.quantity, 0);
  const state = stockState(total);
  const tone = state === 'ok' ? 'text-[#1279bb]' : state === 'low' ? 'text-[#08507f]' : 'text-[#08507f] underline decoration-2';
  return <span className={cn('shrink-0 font-display text-sm font-bold uppercase', tone)}>{total} u.</span>;
}

function ProductRow({ product, onPick }: { product: PosProduct; onPick: (p: PosProduct) => void }) {
  return (
    <li>
      <button type="button" className={ROW} onClick={() => onPick(product)}>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-extrabold uppercase leading-tight text-[#0a6aa8]">{product.name}</span>
          <span className="block truncate text-sm text-text-muted">
            {product.categoryName ? `${product.categoryName} · ` : ''}
            {priceText(product.tiers)}
          </span>
        </span>
        <StockBadge product={product} />
      </button>
    </li>
  );
}

function ServiceRow({ service, onPick }: { service: PosService; onPick: (s: PosService) => void }) {
  return (
    <li>
      <button type="button" className={ROW} onClick={() => onPick(service)}>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-extrabold uppercase leading-tight text-[#0a6aa8]">{service.name}</span>
          <span className="block truncate text-sm text-text-muted">
            {service.categoryName ? `${service.categoryName} · ` : ''}
            {priceText(service.tiers)}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-[#1279bb]">{service.optionGroups.length > 0 ? 'Opciones' : ''}</span>
      </button>
    </li>
  );
}

/** Lista táctil de productos y servicios del puesto, con búsqueda y línea libre. */
export function CatalogPanel({ catalog, kind, onPickProduct, onPickService, onCustom }: CatalogPanelProps) {
  const [tab, setTab] = useState<Tab>(defaultCatalogTab(kind));
  const [query, setQuery] = useState('');
  const products = useMemo(() => searchItems(catalog.products, query), [catalog.products, query]);
  const services = useMemo(() => searchItems(catalog.services, query), [catalog.services, query]);
  const empty = tab === 'products' ? products.length === 0 : services.length === 0;

  return (
    <section aria-label="Catálogo" className="grid content-start gap-3">
      <SegmentedControl
        aria-label="Tipo"
        fullWidth
        value={tab}
        onValueChange={(value) => setTab(value === 'services' ? 'services' : 'products')}
        options={[
          { value: 'products', label: `Productos (${catalog.products.length})` },
          { value: 'services', label: `Servicios (${catalog.services.length})` },
        ]}
      />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
        <Input type="search" aria-label="Buscar" placeholder="Buscar polo, bordado…" value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-12 pl-10 text-base" />
      </div>
      <button type="button" onClick={onCustom} className={cn(ROW, 'min-h-14 border-dashed')}>
        <span className="flex items-center gap-2 font-display text-base font-extrabold uppercase text-[#0a6aa8]">
          <Pencil className="size-4" aria-hidden="true" /> Línea libre
        </span>
        <span className="text-sm text-text-muted">arreglo, extra…</span>
      </button>
      {empty ? (
        <EmptyState title="Sin resultados" description={query ? 'Prueba con otra palabra.' : 'No hay ítems cargados para este puesto.'} />
      ) : (
        <ul className="grid gap-2">
          {tab === 'products'
            ? products.map((product) => <ProductRow key={product.id} product={product} onPick={onPickProduct} />)
            : services.map((service) => <ServiceRow key={service.id} service={service} onPick={onPickService} />)}
        </ul>
      )}
    </section>
  );
}
