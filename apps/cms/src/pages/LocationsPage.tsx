import { useState } from 'react';
import { MapPin, Pencil, Plus } from 'lucide-react';
import type { Location } from '@fa/shared';
import { useLocations } from '../hooks/useCmsData';
import { LOCATION_KIND_LABELS, LocationFormDialog } from '../components/locations/LocationFormDialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { TableSkeleton } from '../components/ui/Skeleton';

/** Puestos de venta: serie y correlativo de la nota, tipo y estado. */
export default function LocationsPage() {
  const { data: locations, loading, error, refetch } = useLocations();
  const [editing, setEditing] = useState<Location | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Puestos"
        description="Los puntos de venta del negocio. Cada uno lleva su propia serie y correlativo de notas de venta."
        actions={
          <Button variant="success" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nuevo puesto
          </Button>
        }
      />

      {loading && <TableSkeleton rows={3} />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {locations && locations.length === 0 && <EmptyState title="Todavía no hay puestos" />}
      {locations && (
        <ul className="grid gap-3 md:grid-cols-2">
          {[...locations]
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((location) => (
              <li key={location.id}>
                <Card className="h-full gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-lg font-bold text-ink">
                        <MapPin className="size-5 shrink-0 text-blue-d" aria-hidden="true" />
                        <span className="truncate">{location.name}</span>
                      </p>
                      <p className="text-sm text-text-muted">{LOCATION_KIND_LABELS[location.kind]}</p>
                    </div>
                    {!location.isActive && <Badge variant="danger">Inactivo</Badge>}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-text-muted">Serie</dt>
                      <dd className="font-display text-xl font-bold text-navy">{location.receiptSeries}</dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Próxima nota</dt>
                      <dd className="font-display text-xl font-bold tabular-nums text-navy">
                        {String(location.receiptNextNumber).padStart(8, '0')}
                      </dd>
                    </div>
                  </dl>
                  {(location.address || location.phone) && (
                    <p className="text-sm text-text-muted">{[location.address, location.phone].filter(Boolean).join(' · ')}</p>
                  )}
                  <Button variant="outline" size="sm" className="self-start" onClick={() => setEditing(location)}>
                    <Pencil aria-hidden="true" />
                    Editar
                  </Button>
                </Card>
              </li>
            ))}
        </ul>
      )}

      {(creating || editing) && (
        <LocationFormDialog
          key={editing?.id ?? 'new'}
          location={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={refetch}
        />
      )}
    </div>
  );
}
