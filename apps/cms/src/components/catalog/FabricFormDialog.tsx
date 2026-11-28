import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import {
  ALLOWED_MEDIA_MIME,
  MEDIA_MAX_UPLOAD_BYTES,
  MEDIA_MAX_UPLOAD_MB,
  fabricSchema,
  fabricUpdateSchema,
  type Fabric,
  type FabricInput,
  type FabricUpdateInput,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { fabricsApi } from '../../lib/catalogApi';
import { mediaUrl } from '../../lib/format';
import { fieldError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastError, toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { FormDialog } from '../ui/FormDialog';
import { TextAreaField, TextField } from '../ui/FormField';
import { NumberField } from '../ui/NumberField';
import { SwitchField } from '../ui/Switch';

interface FabricFormDialogProps {
  /** `null` = tela nueva. */
  fabric: Fabric | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de una tela del catálogo (solo exhibición en la web). La foto se sube al editar. */
export function FabricFormDialog({ fabric, onClose, onSaved }: FabricFormDialogProps) {
  const [name, setName] = useState(fabric?.name ?? '');
  const [weightLabel, setWeightLabel] = useState(fabric?.weightLabel ?? '');
  const [description, setDescription] = useState(fabric?.description ?? '');
  const [displayOrder, setDisplayOrder] = useState<number | null>(fabric?.displayOrder ?? 0);
  const [isActive, setIsActive] = useState(fabric?.isActive ?? true);
  const [imageKey, setImageKey] = useState(fabric?.imageKey ?? null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const { mutate, loading } = useMutation((body: FabricInput | FabricUpdateInput) =>
    fabric ? fabricsApi.update(fabric.id, body as FabricUpdateInput) : fabricsApi.create(body as FabricInput),
  );

  async function handleSubmit() {
    const base = { name, weightLabel, description, displayOrder: displayOrder ?? 0, isActive };
    const parsed = fabric ? parseWith(fabricUpdateSchema, base) : parseWith(fabricSchema, base);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess(fabric ? 'Tela actualizada' : 'Tela creada');
      onSaved();
      onClose();
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file || !fabric) return;
    if (!ALLOWED_MEDIA_MIME[file.type] || ALLOWED_MEDIA_MIME[file.type]?.type !== 'image') {
      toastError('Sube una imagen JPG, PNG, WebP o GIF');
      return;
    }
    if (file.size > MEDIA_MAX_UPLOAD_BYTES) {
      toastError(`La imagen supera el máximo de ${MEDIA_MAX_UPLOAD_MB} MB`);
      return;
    }
    setUploading(true);
    try {
      const updated = await fabricsApi.uploadImage(fabric.id, file);
      setImageKey(updated.imageKey);
      toastSuccess('Foto actualizada');
      onSaved();
    } catch (err) {
      toastError(err instanceof Error ? err.message : 'No se pudo subir la foto');
    } finally {
      setUploading(false);
    }
  }

  return (
    <FormDialog
      open
      title={fabric ? 'Editar tela' : 'Nueva tela'}
      submitLabel={fabric ? 'Guardar cambios' : 'Crear tela'}
      saving={loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField id="fabric-name" label="Nombre" required value={name} error={fieldError(errors, 'name')} onChange={(e) => setName(e.target.value)} />
      <TextField
        id="fabric-weight"
        label="Peso / gramaje"
        placeholder="Ej. 180 g/m²"
        value={weightLabel}
        error={fieldError(errors, 'weightLabel')}
        onChange={(e) => setWeightLabel(e.target.value)}
      />
      <TextAreaField id="fabric-description" label="Descripción" rows={3} value={description} error={fieldError(errors, 'description')} onChange={(e) => setDescription(e.target.value)} />
      <NumberField id="fabric-order" label="Orden" inputMode="numeric" min={0} value={displayOrder} onValueChange={setDisplayOrder} />
      <SwitchField label="Visible en la web" checked={isActive} onCheckedChange={setIsActive} />
      {fabric ? (
        <div className="flex items-center gap-3">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
            {imageKey ? <img src={mediaUrl(imageKey)} alt={`Foto de ${fabric.name}`} className="size-full object-cover" /> : <ImagePlus className="size-6 text-text-muted" aria-label="Sin foto" />}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            {imageKey ? 'Cambiar foto' : 'Subir foto'}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-text-muted">Podrás subir la foto después de crear la tela.</p>
      )}
    </FormDialog>
  );
}
