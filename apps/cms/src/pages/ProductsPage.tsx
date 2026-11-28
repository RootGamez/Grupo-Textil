import { useState } from 'react';
import { CatalogList, type CatalogFilters } from '../components/catalog/CatalogList';
import { useCategories, useDebouncedValue, useProducts } from '../hooks/useCmsData';

export default function ProductsPage() {
  const [filters, setFilters] = useState<CatalogFilters>({ search: '', categoryId: '', active: '' });
  const search = useDebouncedValue(filters.search.trim());
  const { data: categories = [] } = useCategories('product');
  const { data, loading, error, refetch } = useProducts({
    search: search || undefined,
    categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
    active: filters.active || undefined,
  });

  return (
    <CatalogList
      title="Productos"
      description="Prendas con tallas y colores. El precio sale de las escalas (por menor y por mayor)."
      basePath="/catalogo/productos"
      newLabel="Nuevo producto"
      itemLabelPlural="productos"
      items={data}
      categories={categories}
      filters={filters}
      onFiltersChange={setFilters}
      loading={loading}
      error={error}
      onRetry={refetch}
    />
  );
}
