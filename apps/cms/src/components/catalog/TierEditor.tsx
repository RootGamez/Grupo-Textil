import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatPEN, nextTier, resolveTier, type PriceTier } from '@fa/shared';
import { Button } from '../ui/Button';
import { MoneyField } from '../ui/MoneyField';
import { NumberField } from '../ui/NumberField';
import {
  canAddTier,
  draftsError,
  suggestedNextDraft,
  tiersFromDrafts,
  type TierDraft,
} from './tierDrafts';

interface TierEditorProps {
  drafts: readonly TierDraft[];
  onChange: (drafts: TierDraft[]) => void;
  /** Recargo por unidad (servicios: suma de las opciones elegidas) que se agrega al precio de la escala en la vista previa. */
  extraPerUnitCents?: number;
  /** Texto de ayuda cuando no hay escalas. */
  emptyHint?: string;
}

/** Simulador: "con N unidades pagas…". Usa `resolveTier` (misma lógica que la API y el POS). */
function TierPreview({ tiers, extraPerUnitCents = 0 }: { tiers: readonly PriceTier[]; extraPerUnitCents?: number }) {
  const [quantity, setQuantity] = useState<number | null>(12);
  const safeQuantity = quantity !== null && Number.isInteger(quantity) && quantity >= 1 ? quantity : null;
  const tier = safeQuantity === null ? null : resolveTier(tiers, safeQuantity);
  const upcoming = safeQuantity === null ? null : nextTier(tiers, safeQuantity);

  return (
    <div className="rounded-md border border-dashed border-input bg-info-bg/50 p-3" aria-live="polite">
      <NumberField
        label="Vista previa: cantidad total"
        inputMode="numeric"
        min={1}
        max={10000}
        value={quantity}
        onValueChange={setQuantity}
        className="max-w-40"
      />
      <p className="mt-2 text-sm text-ink">
        {tiers.length === 0 ? (
          <>Sin escalas: el precio sale como <strong>A consultar</strong>.</>
        ) : tier === null || safeQuantity === null ? (
          'Escribe una cantidad válida para ver el precio.'
        ) : (
          <>
            <strong className="text-lg tabular-nums">{formatPEN(tier.unitPriceCents + extraPerUnitCents)}</strong> c/u
            {' · '}total <strong className="tabular-nums">{formatPEN((tier.unitPriceCents + extraPerUnitCents) * safeQuantity)}</strong>
            <span className="block text-text-muted">
              Aplica la escala desde {tier.minQty} {tier.minQty === 1 ? 'unidad' : 'unidades'}.
              {upcoming && ` Con ${upcoming.minQty} o más paga ${formatPEN(upcoming.unitPriceCents + extraPerUnitCents)} c/u.`}
            </span>
          </>
        )}
      </p>
    </div>
  );
}

/**
 * Editor de escalas de precio. La escala "desde 1" es el precio por menor; las
 * siguientes son precios por mayor y no pueden subir. Valida con `tiersError`
 * (la misma regla de la API) y muestra una vista previa en vivo.
 */
export function TierEditor({ drafts, onChange, extraPerUnitCents, emptyHint }: TierEditorProps) {
  const error = draftsError(drafts);
  const tiers = tiersFromDrafts(drafts);

  function update(key: string, patch: Partial<Pick<TierDraft, 'minQty' | 'unitPriceCents'>>) {
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }

  return (
    <div className="flex flex-col gap-3">
      {drafts.length === 0 && (
        <p className="rounded-md bg-muted p-3 text-sm text-text-muted">
          {emptyHint ?? 'Sin escalas el precio se muestra como "A consultar". Agrega al menos la escala desde 1 unidad.'}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {drafts.map((draft, index) => (
          <li key={draft.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-end gap-2">
            <NumberField
              label={index === 0 ? 'Desde (unidades)' : `Desde ${index + 1}`}
              inputMode="numeric"
              min={1}
              value={draft.minQty}
              onValueChange={(minQty) => update(draft.key, { minQty })}
            />
            <MoneyField
              label="Precio c/u"
              valueCents={draft.unitPriceCents}
              onChangeCents={(unitPriceCents) => update(draft.key, { unitPriceCents })}
            />
            <Button
              variant="danger-outline"
              size="icon"
              aria-label={`Quitar escala ${index + 1}`}
              onClick={() => onChange(drafts.filter((d) => d.key !== draft.key))}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {error && drafts.length > 0 && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button
        variant="success-outline"
        size="sm"
        className="self-start"
        disabled={!canAddTier(drafts)}
        onClick={() => onChange([...drafts, suggestedNextDraft(drafts)])}
      >
        <Plus aria-hidden="true" />
        Agregar escala
      </Button>
      <TierPreview tiers={tiers} extraPerUnitCents={extraPerUnitCents} />
    </div>
  );
}
