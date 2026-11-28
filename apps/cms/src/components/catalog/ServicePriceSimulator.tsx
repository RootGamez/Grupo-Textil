import { useState } from 'react';
import {
  formatPEN,
  resolveServiceOptions,
  resolveTier,
  surchargeTotal,
  type PriceTier,
  type ServiceOptionGroup,
} from '@fa/shared';
import { NumberField } from '../ui/NumberField';
import { Section } from '../ui/Section';
import { Select } from '../ui/Select';

interface ServicePriceSimulatorProps {
  tiers: readonly PriceTier[];
  groups: readonly ServiceOptionGroup[];
}

/**
 * Prueba el precio como lo calcularía el POS: escala por cantidad total + recargos de las opciones
 * elegidas (`resolveTier`, `resolveServiceOptions`, `surchargeTotal` de @fa/shared).
 */
export function ServicePriceSimulator({ tiers, groups }: ServicePriceSimulatorProps) {
  const [quantity, setQuantity] = useState<number | null>(12);
  const [choice, setChoice] = useState<Record<number, string>>({});
  const optionIds = Object.values(choice).filter(Boolean).map(Number);
  const selection = resolveServiceOptions(
    groups.map((g) => ({ id: g.id, name: g.name, selection: g.selection, isRequired: g.isRequired, options: g.options })),
    optionIds,
  );
  const safeQuantity = quantity !== null && quantity >= 1 && Number.isInteger(quantity) ? quantity : null;
  const tier = safeQuantity === null ? null : resolveTier(tiers, safeQuantity);
  const surcharge = selection.ok ? surchargeTotal(selection.options) : 0;

  return (
    <Section title="Probar el precio" description="Simula una venta: cantidad y opciones elegidas.">
      <NumberField label="Cantidad" inputMode="numeric" min={1} max={10000} value={quantity} onValueChange={setQuantity} className="max-w-40" />
      {groups.map((group) => (
        <Select
          key={group.id}
          label={`${group.name}${group.isRequired ? ' *' : ''}`}
          value={choice[group.id] ?? ''}
          onValueChange={(value) => setChoice({ ...choice, [group.id]: value })}
          options={[
            { value: '', label: group.isRequired ? 'Elige…' : 'Ninguna' },
            ...group.options
              .filter((o) => o.isActive)
              .map((o) => ({ value: String(o.id), label: `${o.label}${o.surchargeCents ? ` (+${formatPEN(o.surchargeCents)})` : ''}` })),
          ]}
        />
      ))}
      <p className="text-sm text-ink" aria-live="polite">
        {!selection.ok ? (
          <span className="font-medium text-destructive">{selection.error}</span>
        ) : tier === null || safeQuantity === null ? (
          <>El precio sale como <strong>A consultar</strong>.</>
        ) : (
          <>
            Precio por unidad <strong className="text-lg tabular-nums">{formatPEN(tier.unitPriceCents + surcharge)}</strong>
            {surcharge > 0 && <span className="text-text-muted"> ({formatPEN(tier.unitPriceCents)} + {formatPEN(surcharge)} de recargos)</span>}
            {' · '}total <strong className="tabular-nums">{formatPEN((tier.unitPriceCents + surcharge) * safeQuantity)}</strong>
          </>
        )}
      </p>
    </Section>
  );
}
