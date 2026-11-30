import { useEffect, useState } from 'react';
import { formatBasisPoints, minSellerUnitCents, settingsUpdateSchema, type BusinessSettings } from '@fa/shared';
import { useBusinessSettings } from '../hooks/useCmsData';
import { useMutation } from '../hooks/useMutation';
import { settingsApi } from '../lib/adminApi';
import { fieldError, parseWith, type FieldErrors } from '../lib/zodForm';
import { toastSuccess } from '../store/toastStore';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { NumberField } from '../components/ui/NumberField';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';

const BP_PER_PERCENT = 100;

/** Porcentaje (con hasta 2 decimales) → puntos básicos enteros. */
const toBasisPoints = (percent: number): number => Math.round(percent * BP_PER_PERCENT);

function SettingsForm({ settings, onSaved }: { settings: BusinessSettings; onSaved: () => void }) {
  const [percent, setPercent] = useState<number | null>(settings.maxSellerDiscountBp / BP_PER_PERCENT);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { mutate, loading } = useMutation(settingsApi.update);

  useEffect(() => {
    setPercent(settings.maxSellerDiscountBp / BP_PER_PERCENT);
  }, [settings]);

  async function handleSave() {
    const parsed = parseWith(settingsUpdateSchema, {
      maxSellerDiscountBp: percent === null ? Number.NaN : toBasisPoints(percent),
    });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess('Ajustes guardados');
      onSaved();
    }
  }

  return (
    <Section
      title="Tope de regateo"
      description="Descuento máximo que un vendedor puede dar sobre el precio de lista. Administradores y dueño no tienen tope."
    >
      <NumberField
        id="max-seller-discount"
        label="Descuento máximo del vendedor"
        value={percent}
        onValueChange={setPercent}
        min={0}
        max={100}
        step={0.5}
        suffix="%"
        inputMode="decimal"
        className="max-w-xs"
        error={fieldError(errors, 'maxSellerDiscountBp')}
        hint="0 % = el vendedor cobra siempre el precio de lista. Las líneas libres y los ítems sin precio de lista no tienen tope."
      />
      {percent !== null && percent >= 0 && percent <= 100 && (
        <p className="rounded-md border border-dashed border-input bg-info-bg/60 p-3 text-sm text-ink">
          Ejemplo: un producto de lista S/ 25.00 se podrá vender como mínimo a{' '}
          <strong>S/ {(minSellerUnitCents(2500, toBasisPoints(percent)) / 100).toFixed(2)}</strong>{' '}
          (tope {formatBasisPoints(toBasisPoints(percent))} %).
        </p>
      )}
      <Button variant="success" className="self-start" loading={loading} onClick={() => void handleSave()}>
        Guardar
      </Button>
    </Section>
  );
}

/** /ajustes/negocio (solo dueño): reglas de negocio que aplica la API. */
export default function BusinessSettingsPage() {
  const { data: settings, loading, error, refetch } = useBusinessSettings();
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Negocio" description="Reglas de venta que aplica el sistema a todos los puestos." />
      {loading && !settings && <Skeleton className="h-60 w-full" />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {settings && <SettingsForm settings={settings} onSaved={refetch} />}
    </div>
  );
}
