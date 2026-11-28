import { serviceSchema, serviceUpdateSchema } from '@fa/shared';
import { SERVICE_CONFIG } from '../db/catalog-config';
import { loadServiceDetail } from '../db/catalog-queries';
import { itemCrudRoutes } from './catalog-items';

const HISTORY_SQL = `SELECT (
    EXISTS (SELECT 1 FROM sale_items WHERE service_id = ?)
    OR EXISTS (SELECT 1 FROM order_items WHERE service_id = ?)
  ) AS has_history`;

/** Servicios: CRUD + escalas (catalog-items). Opciones en service-options.ts, media en catalog-media.ts. */
export const serviceRoutes = itemCrudRoutes({
  config: SERVICE_CONFIG,
  createSchema: serviceSchema,
  updateSchema: serviceUpdateSchema,
  loadDetail: (db, id) => loadServiceDetail(db, { id }),
  historySql: HISTORY_SQL,
});
