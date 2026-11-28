import { useState } from 'react';
import {
  LOCATION_KINDS,
  locationSchema,
  locationUpdateSchema,
  slugify,
  type Location,
  type LocationInput,
  type LocationKind,
  type LocationUpdateInput,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { locationsApi } from '../../lib/adminApi';
import { fieldError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { FormDialog } from '../ui/FormDialog';
import { TextField } from '../ui/FormField';
import { NumberField } from '../ui/NumberField';
import { Select } from '../ui/Select';
import { SwitchField } from '../ui/Switch';

export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  retail: 'Venta de prendas (retail)',
  services: 'Servicios (estampado, bordado…)',
  mixed: 'Mixto',
};

const KIND_OPTIONS = LOCATION_KINDS.map((value) => ({ value, label: LOCATION_KIND_LABELS[value] }));

interface LocationFormDialogProps {
  /** `null` = puesto nuevo. */
  location: Location | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de puesto. La serie de la nota de venta son 4 caracteres A-Z/0-9 (ej. NV01). */
export function LocationFormDialog({ location, onClose, onSaved }: LocationFormDialogProps) {
  const [name, setName] = useState(location?.name ?? '');
  const [slug, setSlug] = useState(location?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(location));
  const [kind, setKind] = useState<LocationKind>(location?.kind ?? 'retail');
  const [address, setAddress] = useState(location?.address ?? '');
  const [phone, setPhone] = useState(location?.phone ?? '');
  const [series, setSeries] = useState(location?.receiptSeries ?? '');
  const [nextNumber, setNextNumber] = useState<number | null>(location?.receiptNextNumber ?? null);
  const [displayOrder, setDisplayOrder] = useState<number | null>(location?.displayOrder ?? 0);
  const [isActive, setIsActive] = useState(location?.isActive ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});

  const { mutate, loading } = useMutation((payload: LocationInput | LocationUpdateInput) =>
    location
      ? locationsApi.update(location.id, payload as LocationUpdateInput)
      : locationsApi.create(payload as LocationInput),
  );

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  async function handleSubmit() {
    const base = {
      slug,
      name,
      kind,
      address,
      phone,
      receiptSeries: series.trim().toUpperCase(),
      displayOrder: displayOrder ?? 0,
      isActive,
    };
    const parsed = location
      ? parseWith(locationUpdateSchema, { ...base, ...(nextNumber !== null ? { receiptNextNumber: nextNumber } : {}) })
      : parseWith(locationSchema, base);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    const result = await mutate(parsed.data);
    if (result !== undefined) {
      toastSuccess(location ? 'Puesto actualizado' : 'Puesto creado');
      onSaved();
      onClose();
    }
  }

  return (
    <FormDialog
      open
      title={location ? 'Editar puesto' : 'Nuevo puesto'}
      submitLabel={location ? 'Guardar cambios' : 'Crear puesto'}
      saving={loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField id="loc-name" label="Nombre" required value={name} error={fieldError(errors, 'name')} onChange={(e) => handleNameChange(e.target.value)} />
      <TextField
        id="loc-slug"
        label="Identificador (slug)"
        value={slug}
        hint="Minúsculas y guiones. Se usa internamente."
        error={fieldError(errors, 'slug')}
        onChange={(e) => {
          setSlugTouched(true);
          setSlug(e.target.value);
        }}
      />
      <Select label="Tipo de puesto" value={kind} onValueChange={(v) => setKind(v as LocationKind)} options={KIND_OPTIONS} hint="Solo indica qué pestañas muestra el POS; no bloquea ventas." />
      <TextField id="loc-address" label="Dirección" value={address} error={fieldError(errors, 'address')} onChange={(e) => setAddress(e.target.value)} />
      <TextField id="loc-phone" label="Teléfono" type="tel" inputMode="tel" value={phone} error={fieldError(errors, 'phone')} onChange={(e) => setPhone(e.target.value)} />
      <TextField
        id="loc-series"
        label="Serie de la nota de venta"
        required
        maxLength={4}
        value={series}
        autoCapitalize="characters"
        hint="4 caracteres, letras o números (ej. NV01)."
        error={fieldError(errors, 'receiptSeries')}
        onChange={(e) => setSeries(e.target.value.toUpperCase())}
      />
      {location && (
        <NumberField
          id="loc-next"
          label="Próximo número de nota"
          inputMode="numeric"
          min={1}
          value={nextNumber}
          onValueChange={setNextNumber}
          hint="Úsalo solo para continuar un talonario. Debe ser mayor al último emitido."
          error={fieldError(errors, 'receiptNextNumber')}
        />
      )}
      <NumberField id="loc-order" label="Orden" inputMode="numeric" min={0} value={displayOrder} onValueChange={setDisplayOrder} />
      <SwitchField label="Puesto activo" description="Los puestos inactivos no aparecen para vender." checked={isActive} onCheckedChange={setIsActive} />
    </FormDialog>
  );
}
