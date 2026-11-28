import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import type { CartLine } from '../../lib/posCart';
import { useCartApi } from '../../store/posCartContext';
import { LineDetails } from './LineDetails';
import { LineNoteDialog } from './LineNoteDialog';

const EXTRA_BUTTON =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-border bg-surface px-3 text-sm font-bold text-text outline-none transition-colors hover:border-forest-line focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40';

interface TicketLineExtrasProps {
  line: CartLine;
  /** Línea ya guardada que este usuario no puede modificar. */
  locked?: boolean;
}

/** Detalle + acción "Nota" de una línea del ticket. */
export function TicketLineExtras({ line, locked = false }: TicketLineExtrasProps) {
  const cart = useCartApi();
  const [editingNote, setEditingNote] = useState(false);
  const label = `${line.name}${line.sizeLabel ? ` ${line.sizeLabel}` : ''}`;

  return (
    <>
      <LineDetails flavors={line.flavorInfo} note={line.note} quantity={line.quantity} />
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={EXTRA_BUTTON} onClick={() => setEditingNote(true)} aria-label={`${line.note ? 'Editar nota' : 'Agregar nota'} de ${label}`}>
            <MessageSquareText className="size-4" aria-hidden="true" />
            Nota
          </button>
        </div>
      )}
      <LineNoteDialog
        target={editingNote ? { title: label, note: line.note ?? null } : null}
        onClose={() => setEditingNote(false)}
        onSave={(note) => {
          cart.getState().updateDetails(line.key, { note });
          setEditingNote(false);
        }}
      />
    </>
  );
}
