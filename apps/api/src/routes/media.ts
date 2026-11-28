import { Hono } from 'hono';
import { isPublicMediaKey } from '@fa/shared';
import type { AppEnv } from '../env';
import { notFound } from '../lib/http-error';

/**
 * Entrega pública de archivos de R2: GET /media/{prefijo}/{id}/{uuid}.ext.
 * La clave lleva barras, por eso se captura con un comodín. Solo se sirven
 * claves bajo prefijos públicos (`isPublicMediaKey`); nunca otras del bucket.
 * La subida y el borrado viven en catalog-media.ts y categories/fabrics.
 */
export const mediaRoutes = new Hono<AppEnv>();

mediaRoutes.get('/:key{.+}', async (c) => {
  const key = c.req.param('key');
  if (!isPublicMediaKey(key)) throw notFound('Archivo no encontrado');

  const object = await c.env.MEDIA.get(key);
  if (!object) throw notFound('Archivo no encontrado');

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  // Impide que el navegador reinterprete (sniff) el contenido con otro MIME.
  headers.set('x-content-type-options', 'nosniff');
  return new Response(object.body, { headers });
});
