import { Hono } from 'hono';
import { whatsappUpdateSchema, type WhatsappConfig } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapWhatsapp, type WhatsappRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { notFound } from '../lib/http-error';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/** Configuración de WhatsApp (fila única id = 1, viene en 0003). Lectura pública en /public/whatsapp. */
export const whatsappRoutes = new Hono<AppEnv>();
whatsappRoutes.use('*', requireAuth, requireAdmin);

export async function loadWhatsapp(db: D1Database): Promise<WhatsappRow> {
  const row = await db.prepare('SELECT * FROM whatsapp_config WHERE id = 1').first<WhatsappRow>();
  if (!row) throw notFound('Configuración de WhatsApp no inicializada');
  return row;
}

whatsappRoutes.get('/', async (c) => c.json<WhatsappConfig>(mapWhatsapp(await loadWhatsapp(c.env.DB))));

whatsappRoutes.patch('/', async (c) => {
  const body = await parseBody(c, whatsappUpdateSchema);
  await loadWhatsapp(c.env.DB);
  const row = await buildPatch(
    c.env.DB,
    'whatsapp_config',
    1,
    { phone_number: body.phoneNumber, message_template: body.messageTemplate },
    "updated_at = datetime('now')",
  ).first<WhatsappRow>();
  return c.json<WhatsappConfig>(mapWhatsapp(row!));
});
