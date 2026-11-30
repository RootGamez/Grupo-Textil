-- Firma de autoría: quién y cuándo hizo la ÚLTIMA edición de un registro
-- operativo. La creación ya queda en created_by/created_at (ventas, pedidos,
-- abonos, gastos), user_id/created_at (movimientos) y opened_by/closed_by
-- (cajas). Solo columnas nulables (aditiva, sin reescribir tablas):
--   NULL = el registro nunca se editó.
-- Ventas, abonos, movimientos y cajas no se editan (se anulan o son
-- append-only), así que no necesitan columnas nuevas.

-- pedidos: orders.updated_at ya existe (se mueve en cada cambio); falta quién.
ALTER TABLE orders ADD COLUMN updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- egresos: fecha y autor de la última edición (NULL mientras no se edite).
ALTER TABLE expenses ADD COLUMN updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE expenses ADD COLUMN updated_at TEXT;

CREATE INDEX idx_orders_updated_by ON orders(updated_by);
CREATE INDEX idx_expenses_updated_by ON expenses(updated_by);
