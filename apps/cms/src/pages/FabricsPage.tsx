import { useState } from 'react';
import { ImageOff, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Fabric } from '@fa/shared';
import { useFabrics } from '../hooks/useCmsData';
import { useAction } from '../hooks/useMutation';
import { fabricsApi } from '../lib/catalogApi';
import { mediaUrl } from '../lib/format';
import { toastSuccess } from '../store/toastStore';
import { FabricFormDialog } from '../components/catalog/FabricFormDialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { TableSkeleton } from '../components/ui/Skeleton';

/** Catálogo de telas: solo se exhibe en la web (no lleva stock ni precio). */
export default function FabricsPage() {
  const { data: fabrics, loading, error, refetch } = useFabrics();
  const [editing, setEditing] = useState<Fabric | null>(null);
  const [creating, setCreating] = useState(false);
  const confirm = useConfirm();
  const { run: remove } = useAction((id: number) => fabricsApi.remove(id));

  async function handleDelete(fabric: Fabric) {
    if (!(await confirm({ title: `¿Eliminar la tela "${fabric.name}"?`, confirmLabel: 'Eliminar' }))) return;
    if ((await remove(fabric.id)).ok) {
      toastSuccess('Tela eliminada');
      refetch();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Telas"
        description="Las telas que mostramos en la web. Es solo una vitrina: no lleva precio ni stock."
        actions={
          <Button variant="success" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nueva tela
          </Button>
        }
      />
      {loading && !fabrics && <TableSkeleton rows={4} />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {fabrics && fabrics.length === 0 && <EmptyState title="Aún no hay telas" />}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {(fabrics ?? []).map((fabric) => (
          <li key={fabric.id}>
            <Card className="h-full flex-row gap-3 p-3">
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                {fabric.imageKey ? <img src={mediaUrl(fabric.imageKey)} alt="" loading="lazy" className="size-full object-cover" /> : <ImageOff className="size-6 text-text-muted" aria-label="Sin foto" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {fabric.name}
                  {!fabric.isActive && <Badge variant="muted">Oculta</Badge>}
                </p>
                {fabric.weightLabel && <p className="text-sm text-text-muted">{fabric.weightLabel}</p>}
                <div className="mt-auto flex gap-1">
                  <Button variant="outline" size="sm" onClick={() => setEditing(fabric)} aria-label={`Editar ${fabric.name}`}>
                    <Pencil aria-hidden="true" />
                    Editar
                  </Button>
                  <Button variant="danger-outline" size="icon" onClick={() => void handleDelete(fabric)} aria-label={`Eliminar ${fabric.name}`}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {(creating || editing) && (
        <FabricFormDialog
          key={editing?.id ?? 'new'}
          fabric={editing}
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
