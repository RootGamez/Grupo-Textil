import { Hono } from 'hono';
import type { Fabric, WhatsappConfig } from '@fa/shared';
import type { AppEnv } from '../env';
import { loadProductDetail, loadServiceDetail } from '../db/catalog-queries';
import { loadActiveFabrics, loadPublicCatalog } from '../db/public-catalog';
import { mapWhatsapp } from '../db/rows';
import { notFound } from '../lib/http-error';
import { loadWhatsapp } from './whatsapp';

/** Lecturas públicas de la web (sin sesión). La cotización y los eventos tienen su rate limit en sus routers. */
export const publicRoutes = new Hono<AppEnv>();

const CACHE_CONTROL = 'public, max-age=60';

// El catálogo cambia poco: un minuto de caché de borde/navegador alivia a D1.
publicRoutes.use('*', async (c, next) => {
  await next();
  if (c.req.method === 'GET' && c.res.ok) c.header('Cache-Control', CACHE_CONTROL);
});

publicRoutes.get('/catalog', async (c) => c.json(await loadPublicCatalog(c.env.DB)));

publicRoutes.get('/products/:slug', async (c) => {
  const detail = await loadProductDetail(c.env.DB, { slug: c.req.param('slug') }, true);
  if (!detail) throw notFound('Producto no encontrado');
  return c.json(detail);
});

publicRoutes.get('/services/:slug', async (c) => {
  const detail = await loadServiceDetail(c.env.DB, { slug: c.req.param('slug') }, true);
  if (!detail) throw notFound('Servicio no encontrado');
  return c.json(detail);
});

publicRoutes.get('/fabrics', async (c) => c.json<Fabric[]>(await loadActiveFabrics(c.env.DB)));

publicRoutes.get('/whatsapp', async (c) =>
  c.json<WhatsappConfig>(mapWhatsapp(await loadWhatsapp(c.env.DB))),
);
