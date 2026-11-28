import { Hono } from 'hono';
import { registerEventSchema } from '@fa/shared';
import type { AppEnv } from '../env';
import { notFound } from '../lib/http-error';
import { parseBody } from '../lib/validate';
import { rateLimit } from '../middleware/rate-limit';

/** Analítica liviana (vista de ficha / clic en cotizar). Se monta en /public/events. */
export const eventRoutes = new Hono<AppEnv>();

// Endpoint público: rate limit por IP para evitar flood de inserts (analítica
// envenenada + costo de escritura en D1).
eventRoutes.post('/', rateLimit((env) => env.EVENTS_LIMITER), async (c) => {
  const { productId, serviceId, type } = await parseBody(c, registerEventSchema);

  // Verificar que el ítem exista y esté publicado antes de insertar: evita basura en
  // `events` y filas que romperían los JOIN de los reportes.
  const table = productId !== undefined ? 'products' : 'services';
  const item = await c.env.DB.prepare(`SELECT id FROM ${table} WHERE id = ? AND is_active = 1`)
    .bind(productId ?? serviceId)
    .first();
  if (!item) throw notFound('Producto o servicio no encontrado');

  await c.env.DB.prepare('INSERT INTO events (product_id, service_id, type) VALUES (?, ?, ?)')
    .bind(productId ?? null, serviceId ?? null, type)
    .run();
  return c.body(null, 201);
});
