import { useState } from 'react';
import { formatPEN, resolveServiceOptions, surchargeTotal, type ServiceOptionGroup } from '@fa/shared';
import type { PosService } from '../../lib/ops/types';
import type { NewCartLine } from '../../lib/posCart';
import { listPriceFor } from '../../lib/posCatalog';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { Chip, QtyStepper } from '../ops/shared';

interface ServicePickerProps {
  service: PosService | null;
  unitsInCart: number;
  onAdd: (line: NewCartLine) => void;
  onClose: () => void;
}

/** Marca/desmarca una opción; en grupos "single" reemplaza la elegida antes en ese grupo. */
function toggleOption(selected: readonly number[], group: ServiceOptionGroup, optionId: number): number[] {
  if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
  if (group.selection === 'multiple') return [...selected, optionId];
  const groupIds = new Set(group.options.map((option) => option.id));
  return [...selected.filter((id) => !groupIds.has(id)), optionId];
}

function optionLabel(label: string, surchargeCents: number): string {
  return surchargeCents > 0 ? `${label} +${formatPEN(surchargeCents)}` : label;
}

function PickerBody({ service, unitsInCart, onAdd, onClose }: Omit<ServicePickerProps, 'service'> & { service: PosService }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const resolved = resolveServiceOptions(service.optionGroups, selected);
  const surcharge = resolved.ok ? surchargeTotal(resolved.options) : 0;
  const base = listPriceFor(service.tiers, unitsInCart + quantity);
  const unit = base === null ? null : base + surcharge;

  function add() {
    if (!resolved.ok) return;
    onAdd({ kind: 'service', serviceId: service.id, name: service.name, quantity, options: resolved.options });
    onClose();
  }

  return (
    <>
      <DialogTitle>{service.name}</DialogTitle>
      <DialogDescription>{service.categoryName || 'Elige las opciones del servicio'}</DialogDescription>
      {service.optionGroups.map((group) => (
        <section key={group.id} aria-label={group.name} className="grid gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-[0.1em] text-text-muted">
            {group.name}
            {group.isRequired ? ' *' : ''}
            {group.selection === 'multiple' ? ' (varias)' : ''}
          </h3>
          <div className="flex flex-wrap gap-2">
            {group.options
              .filter((option) => option.isActive)
              .map((option) => (
                <Chip
                  key={option.id}
                  selected={selected.includes(option.id)}
                  onClick={() => setSelected((current) => toggleOption(current, group, option.id))}
                >
                  {optionLabel(option.label, option.surchargeCents)}
                </Chip>
              ))}
          </div>
        </section>
      ))}
      <div className="flex items-center justify-between gap-3">
        <QtyStepper value={quantity} onChange={setQuantity} label="Cantidad" />
        <div className="text-right">
          <p className="font-display text-2xl font-extrabold tabular-nums text-[#0a6aa8]">{unit === null ? 'A consultar' : formatPEN(unit * quantity)}</p>
          {unit !== null && <p className="text-xs text-text-muted">{formatPEN(unit)} c/u</p>}
        </div>
      </div>
      {!resolved.ok && <p className="text-sm font-semibold text-[#c13526]">{resolved.error}</p>}
      <Button variant="success" size="lg" disabled={!resolved.ok} onClick={add} className="w-full">
        Agregar al ticket
      </Button>
    </>
  );
}

/** Elegir opciones de un servicio (técnica, tamaño, ubicación…) con recargos por unidad. */
export function ServicePicker({ service, ...rest }: ServicePickerProps) {
  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && rest.onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {service && <PickerBody key={service.id} service={service} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}
