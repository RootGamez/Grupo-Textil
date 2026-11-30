import { useState } from 'react';
import type { NewCartLine } from '../../lib/posCart';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { TextField } from '../ui/FormField';
import { QtyStepper } from '../ops/shared';
import { SolesField } from '../ops/SolesField';

interface CustomLineDialogProps {
  open: boolean;
  onAdd: (line: NewCartLine) => void;
  onClose: () => void;
}

function Body({ onAdd, onClose }: Omit<CustomLineDialogProps, 'open'>) {
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [priceCents, setPriceCents] = useState<number | null>(null);
  const ready = description.trim().length > 0 && priceCents !== null;

  function add() {
    if (!ready || priceCents === null) return;
    onAdd({ kind: 'custom', description: description.trim(), quantity, unitPriceCents: priceCents });
    onClose();
  }

  return (
    <>
      <DialogTitle>Línea libre</DialogTitle>
      <DialogDescription>Para un arreglo, bordado suelto o algo que no está en el catálogo. No mueve stock.</DialogDescription>
      <TextField label="Descripción" value={description} maxLength={200} placeholder="Ej. Dobladillo de pantalón" onChange={(event) => setDescription(event.target.value)} />
      <SolesField label="Precio por unidad" valueCents={priceCents} onChange={setPriceCents} size="lg" />
      <QtyStepper value={quantity} onChange={setQuantity} label="Cantidad" />
      <Button variant="success" size="lg" disabled={!ready} onClick={add} className="w-full">
        Agregar al ticket
      </Button>
    </>
  );
}

export function CustomLineDialog({ open, ...rest }: CustomLineDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && rest.onClose()}>
      <DialogContent>{open && <Body {...rest} />}</DialogContent>
    </Dialog>
  );
}
