import { Hono } from 'hono';
import type { Location } from '@fa/shared';
import type { AppEnv } from '../env';
import { loadPosProducts, loadPosServices, type PosProduct, type PosService } from '../db/pos-catalog';
import { mapLocation } from '../db/rows';
import { requireActiveLocation, resolveLocationId } from '../lib/access';
import { optionalIdQuery } from '../lib/params';
import { requireAuth } from '../middleware/auth';

export interface PosCatalog {
  location: Pick<Location, 'id' | 'slug' | 'name' | 'kind'>;
  products: PosProduct[];
  services: PosService[];
}

/** Catálogo del POS: precios (todas las escalas), stock del puesto y opciones de servicio. */
export const posRoutes = new Hono<AppEnv>();
posRoutes.use('*', requireAuth);

// Un vendedor siempre recibe SU puesto; admin/owner deben indicar ?locationId=.
posRoutes.get('/catalog', async (c) => {
  const locationId = resolveLocationId(c.get('user'), optionalIdQuery(c, 'locationId'));
  const location = mapLocation(await requireActiveLocation(c.env.DB, locationId));
  const [products, services] = await Promise.all([
    loadPosProducts(c.env.DB, locationId),
    loadPosServices(c.env.DB),
  ]);
  const body: PosCatalog = {
    location: { id: location.id, slug: location.slug, name: location.name, kind: location.kind },
    products,
    services,
  };
  return c.json(body);
});
