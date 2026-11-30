import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { CategoryKind } from '@fa/shared';
import { useCategories } from '../hooks/useCmsData';
import { useAction } from '../hooks/useMutation';
import { categoriesApi, type CategoryWithCount } from '../lib/catalogApi';
import { toastSuccess } from '../store/toastStore';
import { CategoryFormDialog } from '../components/catalog/CategoryFormDialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { TableSkeleton } from '../components/ui/Skeleton';

const KIND_OPTIONS = [
  { value: 'product', label: 'Productos' },
  { value: 'service', label: 'Servicios' },
];

/** Categorías del catálogo. Un producto va en una categoría de productos y un servicio en una de servicios. */
export default function CategoriesPage() {
  const [kind, setKind] = useState<CategoryKind>('product');
  const { data: categories, loading, error, refetch } = useCategories(kind);
  const [editing, setEditing] = useState<CategoryWithCount | null>(null);
  const [creating, setCreating] = useState(false);
  const confirm = useConfirm();
  const { run: remove } = useAction((id: number) => categoriesApi.remove(id));

  async function handleDelete(category: CategoryWithCount) {
    const ok = await confirm({
      title: `¿Eliminar "${category.name}"?`,
      description: 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
    });
    if (!ok) return;
    if ((await remove(category.id)).ok) {
      toastSuccess('Categoría eliminada');
      refetch();
    }
  }

  const sorted = [...(categories ?? [])].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, 'es'));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Categorías"
        description="Cómo se agrupa el catálogo en la web y en el POS."
        actions={
          <Button variant="success" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nueva categoría
          </Button>
        }
      />

      <SegmentedControl aria-label="Tipo de categoría" value={kind} onValueChange={(v) => setKind(v as CategoryKind)} options={KIND_OPTIONS} />

      {loading && <TableSkeleton rows={4} />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {categories && sorted.length === 0 && (
        <EmptyState title="Aún no hay categorías de este tipo" description="Crea la primera para poder agregar ítems." />
      )}
      <ul className="flex flex-col gap-2">
        {sorted.map((category) => (
          <li key={category.id}>
            <Card className="flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {category.name}
                  {!category.isActive && <Badge variant="muted">Oculta</Badge>}
                </p>
                <p className="truncate text-sm text-text-muted">
                  /{category.slug} · orden {category.displayOrder}
                  {` · ${category.itemCount} ${category.kind === 'product' ? 'productos' : 'servicios'}`}
                  {category.description ? ` · ${category.description}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(category)} aria-label={`Editar ${category.name}`}>
                  <Pencil aria-hidden="true" />
                  Editar
                </Button>
                <Button
                  variant="danger-outline"
                  size="icon"
                  disabled={category.itemCount > 0}
                  title={category.itemCount > 0 ? 'Tiene ítems: muévelos o desactiva la categoría' : undefined}
                  onClick={() => void handleDelete(category)}
                  aria-label={`Eliminar ${category.name}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      {(creating || editing) && (
        <CategoryFormDialog
          key={editing?.id ?? 'new'}
          category={editing}
          kind={editing?.kind ?? kind}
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
