import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ExpenseCategory, ExpenseCategoryNode } from '@fa/shared';
import { CategoryDialog, type CategoryTarget } from '../components/ops/expenses/CategoryDialog';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState } from '../components/ops/shared';
import { Stitched } from '../components/ops/Stitched';
import { Button } from '../components/ui/Button';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Switch } from '../components/ui/Switch';
import { useAsync } from '../hooks/useAsync';
import { deleteExpenseCategory, fetchExpenseCategories, updateExpenseCategory } from '../lib/opsApi';
import { toastError, toastSuccess } from '../store/toastStore';

interface RowProps {
  node: ExpenseCategoryNode;
  onEdit: (category: ExpenseCategory) => void;
  onToggle: (category: ExpenseCategory) => void;
  onDelete: (node: ExpenseCategoryNode) => void;
  onAddChild?: (parent: ExpenseCategory) => void;
}

function CategoryRow({ node, onEdit, onToggle, onDelete, onAddChild }: RowProps) {
  return (
    // En el celular el nombre conserva al menos 10rem y las acciones bajan a una
    // segunda línea (a la derecha) en vez de aplastarlo a una palabra por línea.
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
      <span className="size-4 shrink-0 rounded-full border-2 border-white shadow ring-1 ring-black/10" style={{ backgroundColor: node.color ?? '#3aaee8' }} aria-hidden="true" />
      <span className={node.isActive ? 'min-w-0 flex-1 basis-40 break-words font-semibold' : 'min-w-0 flex-1 basis-40 break-words text-text-muted line-through'}>
        {node.name} <span className="text-xs font-normal text-text-muted">({node.expenseCount})</span>
      </span>
      <div className="ml-auto flex items-center gap-2">
        {onAddChild && (
          <Button variant="success-outline" size="icon" aria-label={`Agregar subcategoría a ${node.name}`} onClick={() => onAddChild(node)}>
            <Plus aria-hidden="true" />
          </Button>
        )}
        <Button variant="ghost" size="icon" aria-label={`Editar ${node.name}`} onClick={() => onEdit(node)}>
          <Pencil aria-hidden="true" />
        </Button>
        <Switch checked={node.isActive} onCheckedChange={() => onToggle(node)} aria-label={`${node.name}: ${node.isActive ? 'activa' : 'desactivada'}`} />
        <Button variant="danger-outline" size="icon" aria-label={`Eliminar ${node.name}`} onClick={() => onDelete(node)}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

/** /gastos/categorias: categorías de gastos en dos niveles. Con gastos asociados se desactivan, no se borran. */
export default function ExpenseCategoriesPage() {
  const result = useAsync(fetchExpenseCategories, []);
  const confirm = useConfirm();
  const [target, setTarget] = useState<CategoryTarget | null>(null);

  const toggle = async (category: ExpenseCategory) => {
    try {
      await updateExpenseCategory(category.id, { isActive: !category.isActive });
      result.refetch();
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'No se pudo cambiar');
    }
  };

  const remove = async (node: ExpenseCategoryNode) => {
    const ok = await confirm({ title: `¿Eliminar «${node.name}»?`, description: 'Solo se puede si no tiene subcategorías ni gastos; si no, desactívala.', confirmLabel: 'Eliminar' });
    if (!ok) return;
    try {
      await deleteExpenseCategory(node.id);
      toastSuccess('Categoría eliminada');
      result.refetch();
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'No se pudo eliminar');
    }
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <Link to="/gastos" className="inline-flex min-h-11 items-center gap-1.5 font-display text-sm font-extrabold uppercase text-[#0a6aa8]">
        <ArrowLeft className="size-4" aria-hidden="true" /> Gastos
      </Link>
      <PageHeader
        title="Categorías de gastos"
        actions={
          <Button variant="success" onClick={() => setTarget('new')}>
            <Plus aria-hidden="true" /> Nueva categoría
          </Button>
        }
      />
      <QueryState loading={result.loading} error={result.error} onRetry={result.refetch} skeletonClass="h-48">
        {!result.data || result.data.length === 0 ? (
          <EmptyState title="Aún no hay categorías" description="Crea una para empezar a registrar gastos." />
        ) : (
          result.data.map((parent) => (
            <Stitched key={parent.id} className="p-3">
              <CategoryRow node={parent} onEdit={setTarget} onToggle={toggle} onDelete={remove} onAddChild={(p) => setTarget({ parent: p })} />
              {parent.children.length > 0 && (
                <div className="ml-6 border-l-2 border-dashed border-[#0a6aa8]/25 pl-3">
                  {parent.children.map((child) => (
                    <CategoryRow key={child.id} node={child} onEdit={setTarget} onToggle={toggle} onDelete={remove} />
                  ))}
                </div>
              )}
            </Stitched>
          ))
        )}
      </QueryState>
      <CategoryDialog target={target} onClose={() => setTarget(null)} onSaved={result.refetch} />
    </div>
  );
}
