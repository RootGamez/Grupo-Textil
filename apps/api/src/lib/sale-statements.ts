import { signedQty } from '@fa/shared';
import type { PricedLineData } from './sale-pricing';

export type ParentKind = 'sale' | 'order';

const SPECS = {
  sale: { items: 'sale_items', fk: 'sale_id', parent: 'sales' },
  order: { items: 'order_items', fk: 'order_id', parent: 'orders' },
} as const;

/**
 * Inserta una línea en `sale_items`/`order_items` tomando el id del padre con
 * `INSERT … SELECT` (alias `p`). `parentWhere` identifica al padre recién
 * creado (p. ej. `p.client_uuid = ?`) y `parentBinds` son sus valores. Nombres
 * de tabla: constantes internas, nunca entrada del usuario.
 */
export function insertLineStatement(
  db: D1Database,
  kind: ParentKind,
  line: PricedLineData,
  parentWhere: string,
  parentBinds: ReadonlyArray<string | number>,
): D1PreparedStatement {
  const spec = SPECS[kind];
  return db
    .prepare(
      `INSERT INTO ${spec.items} (${spec.fk}, line_kind, variant_id, service_id, description, variant_label,
                                  options_json, note, quantity, list_unit_price_cents, unit_price_cents, line_total_cents)
       SELECT p.id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM ${spec.parent} p WHERE ${parentWhere}`,
    )
    .bind(
      line.lineKind,
      line.variantId,
      line.serviceId,
      line.description,
      line.variantLabel,
      line.options === null ? null : JSON.stringify(line.options),
      line.note,
      line.quantity,
      line.listUnitPriceCents,
      line.unitPriceCents,
      line.unitPriceCents * line.quantity,
      ...parentBinds,
    );
}

/** Movimiento `sale` (−qty) en el puesto de la venta recién creada, por línea de producto. */
export function saleMovementStatement(
  db: D1Database,
  line: PricedLineData,
  userId: number,
  clientUuid: string,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type, sale_id, user_id)
       SELECT ?, p.location_id, ?, 'sale', p.id, ? FROM sales p WHERE p.client_uuid = ?`,
    )
    .bind(line.variantId, signedQty('sale', line.quantity), userId, clientUuid);
}

/** Solo las líneas de producto mueven stock (servicios y líneas libres no). */
export const isStockLine = (line: PricedLineData): boolean => line.lineKind === 'product' && line.variantId !== null;

/**
 * Reversa de una venta anulada: un movimiento `sale_void` (+qty) por línea de
 * producto, una sola vez (NOT EXISTS) y solo si la venta quedó anulada.
 */
export function saleVoidMovementsStatement(db: D1Database, saleId: number, userId: number): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type, sale_id, user_id)
       SELECT si.variant_id, s.location_id, si.quantity, 'sale_void', s.id, ?1
         FROM sale_items si JOIN sales s ON s.id = si.sale_id
        WHERE s.id = ?2 AND s.voided_at IS NOT NULL AND si.line_kind = 'product'
          AND NOT EXISTS (SELECT 1 FROM inventory_movements m WHERE m.sale_id = s.id AND m.type = 'sale_void')`,
    )
    .bind(userId, saleId);
}

/** Entrega de un pedido: movimientos `order_delivery` (−qty) en el puesto del pedido, una sola vez. */
export function orderDeliveryMovementsStatement(db: D1Database, orderId: number, userId: number): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type, order_id, user_id)
       SELECT oi.variant_id, o.location_id, -oi.quantity, 'order_delivery', o.id, ?1
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.id = ?2 AND o.status = 'delivered' AND oi.line_kind = 'product'
          AND NOT EXISTS (SELECT 1 FROM inventory_movements m WHERE m.order_id = o.id AND m.type = 'order_delivery')`,
    )
    .bind(userId, orderId);
}
