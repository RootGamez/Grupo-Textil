import type { ItemConfig } from './catalog-config';
import { selectIn } from './in-query';

/**
 * Portadas: la primera media (menor display_order, luego menor id) de cada
 * producto/servicio. Compartido por los listados del CMS, el POS y el catálogo
 * público (evita duplicar la subquery).
 */
export async function coverKeysByItem(
  db: D1Database,
  config: ItemConfig,
  itemIds: readonly number[],
): Promise<Map<number, string>> {
  const covers = new Map<number, string>();
  if (itemIds.length === 0) return covers;

  const rows = await selectIn<{ item_id: number; r2_key: string }>(
    db,
    (placeholders) =>
      `SELECT m.${config.fk} AS item_id, m.r2_key
         FROM ${config.mediaTable} m
        WHERE m.${config.fk} IN (${placeholders})
          AND m.id = (
            SELECT m2.id FROM ${config.mediaTable} m2
             WHERE m2.${config.fk} = m.${config.fk}
             ORDER BY m2.display_order ASC, m2.id ASC LIMIT 1
          )`,
    itemIds,
  );
  for (const row of rows) covers.set(row.item_id, row.r2_key);
  return covers;
}
