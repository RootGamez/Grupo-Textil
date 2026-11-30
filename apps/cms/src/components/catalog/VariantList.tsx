import { useState } from 'react';
import { compareSizes, variantLabel, type ProductVariant } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { productsApi } from '../../lib/catalogApi';
import { toastSuccess } from '../../store/toastStore';
import { Badge } from '../ui/badge';
import { Input } from '../ui/Input';
import { Switch } from '../ui/Switch';

interface VariantRowProps {
  variant: ProductVariant;
  onSaved: () => void;
}

function VariantRow({ variant, onSaved }: VariantRowProps) {
  const [sku, setSku] = useState(variant.sku ?? '');
  const { mutate: save, loading } = useMutation((input: { sku?: string; isActive?: boolean }) =>
    productsApi.updateVariant(variant.id, input),
  );
  const label = variantLabel(variant) || 'Única';

  async function commitSku() {
    if (sku.trim() === (variant.sku ?? '')) return;
    if ((await save({ sku: sku.trim() })) !== undefined) {
      toastSuccess('SKU guardado');
      onSaved();
    }
  }

  async function toggleActive(isActive: boolean) {
    if ((await save({ isActive })) !== undefined) {
      toastSuccess(isActive ? 'Variante activada' : 'Variante desactivada');
      onSaved();
    }
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md border border-border bg-white p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
      <p className="flex items-center gap-2 font-semibold text-ink">
        {label}
        {!variant.isActive && <Badge variant="muted">Inactiva</Badge>}
      </p>
      <label className="order-3 col-span-2 flex items-center gap-2 sm:order-none sm:col-span-1">
        <span className="sr-only">SKU de {label}</span>
        <Input
          value={sku}
          placeholder="SKU (opcional)"
          maxLength={40}
          disabled={loading}
          onChange={(e) => setSku(e.target.value)}
          onBlur={() => void commitSku()}
        />
      </label>
      <div className="flex items-center gap-2 text-sm text-text-muted">
        <span className="sr-only sm:not-sr-only" aria-hidden="true">Activa</span>
        <Switch
          checked={variant.isActive}
          disabled={loading}
          aria-label={`Variante ${label} activa`}
          onCheckedChange={(next) => void toggleActive(next)}
        />
      </div>
    </li>
  );
}

interface VariantListProps {
  variants: readonly ProductVariant[];
  onSaved: () => void;
}

/** Variantes existentes. No se borran (tienen stock e historial): se desactivan. */
export function VariantList({ variants, onSaved }: VariantListProps) {
  const sorted = [...variants].sort(
    (a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, 'es'),
  );
  if (sorted.length === 0) return <p className="text-sm text-text-muted">Este producto aún no tiene variantes.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {sorted.map((variant) => (
        <VariantRow key={`${variant.id}-${variant.sku ?? ''}-${variant.isActive}`} variant={variant} onSaved={onSaved} />
      ))}
    </ul>
  );
}
