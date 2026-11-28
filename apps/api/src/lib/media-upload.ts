import type { Context } from 'hono';
import {
  ALLOWED_MEDIA_MIME,
  MEDIA_MAX_UPLOAD_BYTES,
  MEDIA_MAX_UPLOAD_MB,
  isPublicMediaKey,
  type MediaType,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { badRequest, HttpError } from './http-error';

export interface UploadedMedia {
  key: string;
  type: MediaType;
}

async function readFile(c: Context<AppEnv>): Promise<File> {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw badRequest('Se espera multipart/form-data con el archivo en el campo "file"');
  }
  const file = form.get('file');
  if (!(file instanceof File)) throw badRequest('Se requiere un archivo en el campo "file"');
  return file;
}

/**
 * Valida y sube un archivo a R2. Clave: `{prefix}{ownerId}/{uuid}.{ext}`; la
 * extensión sale de la tabla de MIME permitidos, nunca del nombre del cliente.
 * `prefix` debe ser uno de PUBLIC_MEDIA_PREFIXES (lo comprueba isPublicMediaKey).
 */
export async function uploadMedia(c: Context<AppEnv>, prefix: string, ownerId: number): Promise<UploadedMedia> {
  const file = await readFile(c);
  const rule = ALLOWED_MEDIA_MIME[file.type];
  if (!rule) throw badRequest('Tipo de archivo no permitido (usar JPG, PNG, WebP, GIF, MP4 o WebM)');
  if (file.size > MEDIA_MAX_UPLOAD_BYTES) {
    throw badRequest(`El archivo supera el máximo de ${MEDIA_MAX_UPLOAD_MB} MB`);
  }
  const key = `${prefix}${ownerId}/${crypto.randomUUID()}.${rule.ext}`;
  if (!isPublicMediaKey(key)) throw new Error(`prefijo de media no público: ${prefix}`);
  if (!c.env.MEDIA) throw new HttpError(409, 'El almacenamiento de archivos no está configurado');
  await c.env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  return { key, type: rule.type };
}

/** Borra objetos de R2 sin romper la respuesta si alguno falla (quedaría huérfano, no roto). */
export async function deleteMediaObjects(c: Context<AppEnv>, keys: readonly string[]): Promise<void> {
  if (keys.length === 0 || !c.env.MEDIA) return;
  const results = await Promise.allSettled(keys.map((key) => c.env.MEDIA.delete(key)));
  for (const result of results) {
    if (result.status === 'rejected') console.error('media: no se pudo borrar un objeto de R2');
  }
}
