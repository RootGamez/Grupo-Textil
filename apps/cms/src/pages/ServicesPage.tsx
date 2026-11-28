import { useState } from 'react';
import { CatalogList, type CatalogFilters } from '../components/catalog/CatalogList';
import { useCategories, useDebouncedValue, useServices } from '../hooks/useCmsData';

export default function ServicesPage() {
  const [filters, setFilters] = useState<CatalogFilters>({ search: '', categoryId: '', active: '' });
  const search = useDebouncedValue(filters.search.trim());
  const { data: categories = [] } = useCategories('service');
  const { data, loading, error, refetch } = useServices({
    search: search || undefined,
    categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
    active: filters.active || undefined,
  });

  return (
    <CatalogList
      title="Servicios"
      description="Estampado, bordado y otros trabajos. El precio es la escala por cantidad más los recargos de las opciones."
      basePath="/catalogo/servicios"
      newLabel="Nuevo servicio"
      itemLabelPlural="servicios"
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
