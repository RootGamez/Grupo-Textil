import { useAsync } from '../hooks/useAsync';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker } from '../components/ops/shared';
import { OpenRegisterPanel } from '../components/pos/OpenRegisterPanel';
import { PosWorkspace } from '../components/pos/PosWorkspace';
import { SessionBar } from '../components/pos/SessionBar';
import { EmptyState } from '../components/ui/EmptyState';
import { useActiveLocation, useCurrentSession, usePaymentMethods } from '../lib/ops/hooks';
import { fetchPosCatalog } from '../lib/opsApi';

/** /pos: vender en el puesto activo. Sin caja abierta solo se ofrece abrirla. */
export default function PosPage() {
  const active = useActiveLocation();
  const { locationId, location } = active;
  const session = useCurrentSession(locationId);
  const { methods } = usePaymentMethods();
  const isOpen = Boolean(session.data);
  const catalog = useAsync(
    () => (locationId !== null && isOpen ? fetchPosCatalog(locationId) : Promise.resolve(null)),
    [locationId, isOpen],
  );

  if (!active.loading && !active.error && !location) {
    return <EmptyState title="Sin puesto asignado" description="Pide a un administrador que te asigne un puesto." />;
  }

  const retry = () => {
    active.retry();
    session.refetch();
  };

  return (
    <div className="grid gap-4">
      <PageHeader title="Vender" actions={<StallPicker active={active} />} />
      <QueryState loading={active.loading || session.loading} error={active.error ?? session.error} onRetry={retry}>
        {location && session.data === null && (
          <OpenRegisterPanel stallName={location.name} locationId={active.isAdmin ? location.id : undefined} onOpened={session.refetch} />
        )}
        {location && session.data && (
          <>
            <SessionBar stallName={location.name} session={session.data} />
            <QueryState loading={catalog.loading} error={catalog.error} onRetry={catalog.refetch} skeletonClass="h-64">
              {catalog.data && (
                <PosWorkspace
                  catalog={catalog.data}
                  location={location}
                  methods={methods}
                  adminLocationId={active.isAdmin ? location.id : undefined}
                  onSold={session.refetch}
                />
              )}
            </QueryState>
          </>
        )}
      </QueryState>
    </div>
  );
}
