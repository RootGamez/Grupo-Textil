import { useParams } from 'react-router-dom';
import { serviceUpdateSchema } from '@fa/shared';
import { useAsync } from '../hooks/useAsync';
import { servicesApi } from '../lib/catalogApi';
import { DeleteItemSection } from '../components/catalog/DeleteItemSection';
import { basicsFromItem } from '../components/catalog/ItemBasicsFields';
import { ItemBasicsSection } from '../components/catalog/ItemBasicsSection';
import { MediaManager } from '../components/catalog/MediaManager';
import { NewServiceForm } from '../components/catalog/NewServiceForm';
import { OptionGroupsSection } from '../components/catalog/OptionGroupsSection';
import { ServicePriceSimulator } from '../components/catalog/ServicePriceSimulator';
import { TiersSection } from '../components/catalog/TiersSection';
import { Badge } from '../components/ui/badge';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';

function EditService({ id }: { id: number }) {
  const { data: service, loading, error, refetch } = useAsync(() => servicesApi.get(id), [id]);

  if (loading && !service) return <Skeleton className="h-96 w-full" />;
  if (error || !service) return <ErrorState message={error ?? 'No encontramos este servicio'} onRetry={refetch} />;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={service.name}
        backTo={{ to: '/catalogo/servicios', label: 'Servicios' }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {service.category.name}
            {!service.isActive && <Badge variant="danger">Inactivo</Badge>}
          </span>
        }
      />
      <ItemBasicsSection
        key={`basics-${service.id}-${service.updatedAt}`}
        kind="service"
        initial={basicsFromItem(service)}
        schema={serviceUpdateSchema}
        save={(body) => servicesApi.update(id, body)}
        onSaved={refetch}
      />
      <TiersSection
        key={`tiers-${JSON.stringify(service.tiers)}`}
        initialTiers={service.tiers}
        save={(tiers) => servicesApi.putTiers(id, tiers)}
        onSaved={refetch}
        description="Precio por unidad según la cantidad total. Sin escalas el servicio sale como “A consultar”."
      />
      <OptionGroupsSection serviceId={id} groups={service.optionGroups} onChanged={refetch} />
      <ServicePriceSimulator tiers={service.tiers} groups={service.optionGroups} />
      <Section title="Fotos y videos" description="Trabajos de ejemplo. La primera es la portada.">
        <MediaManager resource="services" itemId={id} media={service.media} onChange={refetch} />
      </Section>
      <DeleteItemSection name={service.name} noun="servicio" backTo="/catalogo/servicios" remove={() => servicesApi.remove(id)} />
    </div>
  );
}

/** `/catalogo/servicios/nuevo` crea; `/catalogo/servicios/:id` edita por secciones. */
export default function ServiceFormPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (id === 'nuevo') return <NewServiceForm />;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return <ErrorState message="El enlace del servicio no es válido" />;
  }
  return <EditService id={numeric} />;
}
