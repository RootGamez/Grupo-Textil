/**
 * Numeración de pedidos. `number = COALESCE(MAX(number), 0) + 1` y
 * `code = 'PED-' || printf('%06d', number)` se calculan DENTRO del INSERT
 * (mismo formato que `formatOrderCode` de @fa/shared y el CHECK de la tabla).
 * Si dos pedidos chocan en `number`, la API reintenta (ver sale-order-write).
 */
export const ORDER_INSERT_SQL = `INSERT INTO orders (number, code, location_id, customer_id, customer_name, customer_phone,
                                                     quote_id, list_total_cents, total_cents, due_date, notes, client_uuid, created_by)
       SELECT n.next, 'PED-' || printf('%06d', n.next), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         FROM (SELECT COALESCE(MAX(number), 0) + 1 AS next FROM orders) n`;
