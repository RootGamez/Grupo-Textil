import { Hono } from 'hono';
import { settingsUpdateSchema, type BusinessSettings } from '@fa/shared';
import type { AppEnv } from '../env';
import { requireAuth, requireRole } from '../middleware/auth';
import { loadSettings, mapSettings, type SettingsRow } from '../lib/settings';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/**
 * Ajustes del negocio (fila única). Lectura para cualquier usuario logueado
 * (el POS necesita el tope de regateo); escritura solo del owner.
 */
export const settingsRoutes = new Hono<AppEnv>();
settingsRoutes.use('*', requireAuth);

settingsRoutes.get('/', async (c) => c.json<BusinessSettings>(mapSettings(await loadSettings(c.env.DB))));

settingsRoutes.patch('/', requireRole('owner'), async (c) => {
  const body = await parseBody(c, settingsUpdateSchema);
  await loadSettings(c.env.DB);
  const row = await buildPatch(
    c.env.DB,
    'business_settings',
    1,
    { max_seller_discount_bp: body.maxSellerDiscountBp },
    "updated_at = datetime('now')",
  ).first<SettingsRow>();
  return c.json<BusinessSettings>(mapSettings(row!));
});
