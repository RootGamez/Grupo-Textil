import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useAction } from '../../hooks/useMutation';
import type { DeleteResult } from '../../lib/catalogApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { useConfirm } from '../ui/ConfirmDialog';
import { Section } from '../ui/Section';

interface DeleteItemSectionProps {
  name: string;
  /** "producto" | "servicio" */
  noun: string;
  remove: () => Promise<DeleteResult>;
  /** Ruta del listado a la que volver. */
  backTo: string;
}

/**
 * Eliminar: sin historial se borra de verdad; si ya se vendió, la API lo desactiva
 * (el historial se conserva) y se avisa.
 */
export function DeleteItemSection({ name, noun, remove, backTo }: DeleteItemSectionProps) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { run, loading } = useAction(remove);

  async function handleDelete() {
    const ok = await confirm({
      title: `¿Eliminar "${name}"?`,
      description: `Si el ${noun} ya tiene ventas, pedidos o movimientos de stock no se borra: queda desactivado y deja de mostrarse.`,
      confirmLabel: 'Eliminar',
    });
    if (!ok) return;
    const result = await run();
    if (!result.ok) return;
    toastSuccess(result.data?.deactivated ? `El ${noun} tenía historial: quedó desactivado` : `${noun[0]!.toUpperCase()}${noun.slice(1)} eliminado`);
    navigate(backTo, { replace: true });
  }

  return (
    <Section title="Eliminar" description={`Quita este ${noun} del catálogo.`}>
      <Button variant="danger" className="self-start" loading={loading} onClick={() => void handleDelete()}>
        <Trash2 aria-hidden="true" />
        Eliminar {noun}
      </Button>
    </Section>
  );
}
