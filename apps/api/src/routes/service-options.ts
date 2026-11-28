import { Hono } from 'hono';
import {
  optionGroupSchema,
  optionGroupUpdateSchema,
  serviceOptionSchema,
  serviceOptionUpdateSchema,
  type ServiceOption,
  type ServiceOptionGroup,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { loadOptionGroups } from '../db/catalog-queries';
import { mapOption, mapOptionGroup, type OptionGroupRow, type OptionRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { notFound } from '../lib/http-error';
import { requireIdParam } from '../lib/params';
import { deleted } from '../lib/delete-outcome';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

const guarded = (): Hono<AppEnv> => {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireAuth, requireAdmin);
  return routes;
};

/**
 * Las opciones solo viven como snapshot (`options_json`) en ventas, pedidos y
 * cotizaciones, sin FK: se pueden borrar de verdad sin romper historial.
 */

/** Se monta en /services: POST /services/:id/option-groups. */
export const serviceOptionGroupRoutes = guarded();

serviceOptionGroupRoutes.post('/:id/option-groups', async (c) => {
  const serviceId = requireIdParam(c);
  const body = await parseBody(c, optionGroupSchema);
  const service = await c.env.DB.prepare('SELECT id FROM services WHERE id = ?').bind(serviceId).first();
  if (!service) throw notFound('Servicio no encontrado');
  const row = await c.env.DB.prepare(
    `INSERT INTO service_option_groups (service_id, name, selection, is_required, display_order)
     VALUES (?, ?, ?, ?, ?) RETURNING *`,
  )
    .bind(serviceId, body.name, body.selection, Number(body.isRequired), body.displayOrder)
    .first<OptionGroupRow>();
  return c.json<ServiceOptionGroup>(mapOptionGroup(row!, []), 201);
});

serviceOptionGroupRoutes.get('/:id/option-groups', async (c) => {
  const serviceId = requireIdParam(c);
  const groups = await loadOptionGroups(c.env.DB, [serviceId], false);
  return c.json<ServiceOptionGroup[]>(groups.get(serviceId) ?? []);
});

/** Se monta en /option-groups. */
export const optionGroupRoutes = guarded();

optionGroupRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, optionGroupUpdateSchema);
  const row = await buildPatch(c.env.DB, 'service_option_groups', id, {
    name: body.name,
    selection: body.selection,
    is_required: body.isRequired,
    display_order: body.displayOrder,
  }).first<OptionGroupRow>();
  if (!row) throw notFound('Grupo de opciones no encontrado');
  const groups = await loadOptionGroups(c.env.DB, [row.service_id], false);
  return c.json<ServiceOptionGroup>(groups.get(row.service_id)!.find((group) => group.id === id)!);
});

optionGroupRoutes.delete('/:id', async (c) => {
  const result = await c.env.DB.prepare('DELETE FROM service_option_groups WHERE id = ?')
    .bind(requireIdParam(c))
    .run();
  if (result.meta.changes === 0) throw notFound('Grupo de opciones no encontrado');
  return deleted(c);
});

optionGroupRoutes.post('/:id/options', async (c) => {
  const groupId = requireIdParam(c);
  const body = await parseBody(c, serviceOptionSchema);
  const group = await c.env.DB.prepare('SELECT id FROM service_option_groups WHERE id = ?').bind(groupId).first();
  if (!group) throw notFound('Grupo de opciones no encontrado');
  const row = await c.env.DB.prepare(
    `INSERT INTO service_options (group_id, label, surcharge_cents, display_order, is_active)
     VALUES (?, ?, ?, ?, ?) RETURNING *`,
  )
    .bind(groupId, body.label, body.surchargeCents, body.displayOrder, Number(body.isActive))
    .first<OptionRow>();
  return c.json<ServiceOption>(mapOption(row!), 201);
});

/** Se monta en /service-options. */
export const serviceOptionRoutes = guarded();

serviceOptionRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, serviceOptionUpdateSchema);
  const row = await buildPatch(c.env.DB, 'service_options', id, {
    label: body.label,
    surcharge_cents: body.surchargeCents,
    display_order: body.displayOrder,
    is_active: body.isActive,
  }).first<OptionRow>();
  if (!row) throw notFound('Opción no encontrada');
  return c.json<ServiceOption>(mapOption(row));
});

serviceOptionRoutes.delete('/:id', async (c) => {
  const result = await c.env.DB.prepare('DELETE FROM service_options WHERE id = ?')
    .bind(requireIdParam(c))
    .run();
  if (result.meta.changes === 0) throw notFound('Opción no encontrada');
  return deleted(c);
});
