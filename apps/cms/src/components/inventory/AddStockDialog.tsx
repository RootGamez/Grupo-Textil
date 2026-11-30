import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Location } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { inventoryApi } from '../../lib/inventoryApi';
import { cn } from '../../lib/utils';
import { toastSuccess } from '../../store/toastStore';
import { FormDialog } from '../ui/FormDialog';
import { Select } from '../ui/Select';
import { sizeText, stockItemsFromDraft, type ProductStock } from './stockCards';

const MAX_QTY = 100000;
const stepBtn =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-navy bg-white text-navy outline-none transition-colors hover:bg-navy hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue active:translate-y-px disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-5';

function QtyStepper({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const clamp = (n: number) => Math.min(MAX_QTY, Math.max(0, Math.trunc(n)));
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" className={stepBtn} aria-label={`Quitar una unidad de ${label}`} disabled={value <= 0} onClick={() => onChange(clamp(value - 1))}>
        <Minus aria-hidden="true" />
      </button>
      <input
        aria-label={`Cantidad de ${label}`}
        inputMode="numeric"
        pattern="[0-9]*"
        value={value === 0 ? '' : String(value)}
        placeholder="0"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, '')) || 0))}
        className={cn(
          'h-11 w-16 rounded-md border-2 border-input bg-white text-center font-display text-2xl font-extrabold tabular-nums text-ink outline-none focus-visible:border-blue focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-blue',
          value > 0 && 'border-navy',
        )}
      />
      <button type="button" className={stepBtn} aria-label={`Agregar una unidad de ${label}`} onClick={() => onChange(clamp(value + 1))}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

interface AddStockDialogProps {
  product: ProductStock;
  locations: readonly Location[];
  /** Puesto preseleccionado (el filtro de la página, o el primero). */
  defaultLocationId: number | null;
  /** Cantidad actual por variante en el puesto elegido (para mostrar "Ahora: N"). */
  currentQty: (variantId: number, locationId: number) => number;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Añadir existencias en un toque: una fila por talla con +/- grandes; solo se envían las que tienen
 * cantidad. Usa el ingreso de producción (`POST /inventory/production`), que deja su movimiento.
 */
export function AddStockDialog({ product, locations, defaultLocationId, currentQty, onClose, onDone }: AddStockDialogProps) {
  const active = locations.filter((l) => l.isActive);
  const [locationId, setLocationId] = useState(String(defaultLocationId ?? active[0]?.id ?? ''));
  const [draft, setDraft] = useState<Record<number, number>>({});
  const [error, setError] = useState<string | null>(null);
  const { mutate, loading } = useMutation(inventoryApi.production);

  const items = stockItemsFromDraft(draft);
  const units = items.reduce((sum, i) => sum + i.quantity, 0);
  const multiColor = product.colors.length > 1 || (product.colors[0]?.color ?? '') !== '';

  async function handleSubmit() {
    if (items.length === 0 || !locationId) {
      setError('Suma al menos una unidad en alguna talla.');
      return;
    }
    setError(null);
    const result = await mutate({ locationId: Number(locationId), items, note: '' });
    if (result) {
      toastSuccess(`Se sumaron ${units} ${units === 1 ? 'unidad' : 'unidades'} a ${product.name}`);
      onDone();
      onClose();
    }
  }

  return (
    <FormDialog
      open
      title="Añadir existencias"
      description={product.name}
      submitLabel={units > 0 ? `Guardar (+${units})` : 'Guardar'}
      saving={loading}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      {active.length > 1 && (
        <Select label="¿En qué puesto?" value={locationId} onValueChange={setLocationId} options={active.map((l) => ({ value: String(l.id), label: l.name }))} />
      )}
      {product.colors.map((group) => (
        <section key={group.color || 'sin-color'} className="flex flex-col gap-2">
          {multiColor && <h4 className="text-sm font-bold uppercase tracking-wider text-text-muted">{group.color || 'Sin color'}</h4>}
          <ul className="flex flex-col divide-y divide-border">
            {group.variants.map((variant) => {
              const label = `${sizeText(variant)}${multiColor && variant.color ? ` ${variant.color}` : ''}`;
              const now = locationId ? currentQty(variant.variantId, Number(locationId)) : 0;
              const added = draft[variant.variantId] ?? 0;
              return (
                <li key={variant.variantId} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="font-display text-xl font-extrabold uppercase leading-none text-ink">{sizeText(variant)}</p>
                    <p className={cn('mt-1 text-sm tabular-nums', now < 0 ? 'font-semibold text-destructive' : 'text-text-muted')}>
                      Ahora: {now}
                      {added > 0 && <span className="font-semibold text-navy"> → {now + added}</span>}
                    </p>
                  </div>
                  <QtyStepper label={label} value={added} onChange={(value) => setDraft((d) => ({ ...d, [variant.variantId]: value }))} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </FormDialog>
  );
}
