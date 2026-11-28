import { useParams } from 'react-router-dom';
import { productUpdateSchema } from '@fa/shared';
import { useAsync } from '../hooks/useAsync';
import { productsApi } from '../lib/catalogApi';
import { DeleteItemSection } from '../components/catalog/DeleteItemSection';
import { ItemBasicsSection } from '../components/catalog/ItemBasicsSection';
import { basicsFromItem } from '../components/catalog/ItemBasicsFields';
import { MediaManager } from '../components/catalog/MediaManager';
import { NewProductForm } from '../components/catalog/NewProductForm';
import { TiersSection } from '../components/catalog/TiersSection';
import { VariantsSection } from '../components/catalog/VariantsSection';
import { Badge } from '../components/ui/badge';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';

function EditProduct({ id }: { id: number }) {
  const { data: product, loading, error, refetch } = useAsync(() => productsApi.get(id), [id]);

  if (loading && !product) return <Skeleton className="h-96 w-full" />;
  if (error || !product) return <ErrorState message={error ?? 'No encontramos este producto'} onRetry={refetch} />;

  // `key` con updatedAt: tras guardar, cada sección vuelve a leer lo que dejó la API.
  const version = `${product.id}-${product.updatedAt}`;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={product.name}
        backTo={{ to: '/catalogo/productos', label: 'Productos' }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {product.category.name}
            {!product.isActive && <Badge variant="danger">Inactivo</Badge>}
          </span>
        }
      />
      <ItemBasicsSection
        key={`basics-${version}`}
        kind="product"
        initial={basicsFromItem(product)}
        schema={productUpdateSchema}
        save={(body) => productsApi.update(id, body)}
        onSaved={refetch}
      />
      <TiersSection
        key={`tiers-${JSON.stringify(product.tiers)}`}
        initialTiers={product.tiers}
        save={(tiers) => productsApi.putTiers(id, tiers)}
        onSaved={refetch}
        description="Precio por menor (desde 1) y por mayor. La cantidad que decide la escala es el total del producto, sumando todas sus tallas."
      />
      <VariantsSection productId={id} variants={product.variants} onSaved={refetch} />
      <Section title="Fotos y videos" description="La primera es la portada en la web y el POS.">
        <MediaManager resource="products" itemId={id} media={product.media} onChange={refetch} />
      </Section>
      <DeleteItemSection name={product.name} noun="producto" backTo="/catalogo/productos" remove={() => productsApi.remove(id)} />
    </div>
  );
}

/** `/catalogo/productos/nuevo` crea; `/catalogo/productos/:id` edita por secciones. */
export default function ProductFormPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (id === 'nuevo') return <NewProductForm />;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return <ErrorState message="El enlace del producto no es válido" />;
  }
  return <EditProduct id={numeric} />;
}
