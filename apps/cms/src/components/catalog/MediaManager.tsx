import { useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, Trash2, Upload } from 'lucide-react';
import { ALLOWED_MEDIA_MIME, MEDIA_MAX_UPLOAD_BYTES, MEDIA_MAX_UPLOAD_MB, type MediaItem } from '@fa/shared';
import { useAction, useMutation } from '../../hooks/useMutation';
import { mediaApi, type CatalogResource } from '../../lib/catalogApi';
import { mediaUrl } from '../../lib/format';
import { toastError, toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { useConfirm } from '../ui/ConfirmDialog';

interface MediaManagerProps {
  resource: CatalogResource;
  itemId: number;
  media: readonly MediaItem[];
  onChange: () => void;
}

/**
 * Fotos y videos de un producto o servicio. La primera es la portada. Valida tipo y tamaño con
 * las mismas reglas de @fa/shared que aplica la API. Los controles siempre están visibles
 * (en el celular no hay hover).
 */
export function MediaManager({ resource, itemId, media, onChange }: MediaManagerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const confirm = useConfirm();
  const { run: remove } = useAction((id: number) => mediaApi.remove(resource, id));
  const { mutate: reorder } = useMutation((id: number, order: number) => mediaApi.setOrder(resource, id, order));
  const sorted = [...media].sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_MEDIA_MIME[file.type]) {
      toastError('Tipo de archivo no permitido. Usa JPG, PNG, WebP, GIF, MP4 o WebM.');
      return;
    }
    if (file.size > MEDIA_MAX_UPLOAD_BYTES) {
      toastError(`El archivo supera el máximo de ${MEDIA_MAX_UPLOAD_MB} MB`);
      return;
    }
    setUploading(true);
    try {
      await mediaApi.upload(resource, itemId, file);
      toastSuccess('Archivo subido');
      onChange();
    } catch (err) {
      toastError(err instanceof Error ? err.message : 'No se pudo subir el archivo');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove(item: MediaItem) {
    if (!(await confirm({ title: '¿Quitar este archivo?', confirmLabel: 'Quitar' }))) return;
    if ((await remove(item.id)).ok) {
      toastSuccess('Archivo quitado');
      onChange();
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const current = sorted[index];
    const other = sorted[index + direction];
    if (!current || !other) return;
    // Los órdenes pueden estar repetidos: se reasignan posiciones consecutivas en vez de intercambiar valores.
    const reordered = sorted.map((item) => item.id);
    reordered[index] = other.id;
    reordered[index + direction] = current.id;
    await Promise.all(reordered.map((id, position) => reorder(id, position)));
    onChange();
  }

  return (
    <div className="flex flex-col gap-3">
      {sorted.length === 0 && <p className="text-sm text-text-muted">Aún no hay fotos. La primera será la portada.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {sorted.map((item, index) => (
          <li key={item.id} className="overflow-hidden rounded-md border border-border bg-white">
            <div className="relative aspect-square bg-muted">
              {item.type === 'video' ? (
                <video src={mediaUrl(item.r2Key)} className="size-full object-cover" muted preload="metadata" />
              ) : (
                <img src={mediaUrl(item.r2Key)} alt={index === 0 ? 'Portada' : `Foto ${index + 1}`} className="size-full object-cover" />
              )}
              {index === 0 && (
                <span className="tag-sew absolute left-1.5 top-1.5 bg-navy text-white [--thread:rgba(255,255,255,.55)]">Portada</span>
              )}
            </div>
            <div className="flex items-center justify-between p-1">
              <Button variant="ghost" size="icon" disabled={index === 0} aria-label="Mover antes" onClick={() => void handleMove(index, -1)}>
                <ArrowLeft aria-hidden="true" />
              </Button>
              <Button variant="danger-outline" size="icon" aria-label="Quitar archivo" onClick={() => void handleRemove(item)}>
                <Trash2 aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="icon" disabled={index === sorted.length - 1} aria-label="Mover después" onClick={() => void handleMove(index, 1)}>
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={handleFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <Button variant="secondary" className="self-start" loading={uploading} onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden="true" />
        Subir foto o video
      </Button>
    </div>
  );
}
