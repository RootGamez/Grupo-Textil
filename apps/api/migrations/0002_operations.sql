-- F&A Grupo Textil — operación: clientes, caja por puesto, ventas, pedidos con
-- abonos, inventario (libro mayor) y gastos. Contrato en docs/DOMAIN.md.
--
-- Ingresos del dashboard = Σ sales.total_cents (no anuladas)
--                        + Σ order_payments.amount_cents (no anulados).
-- Un pedido NUNCA genera una venta: su dinero entra solo por abonos, así no
-- hay doble conteo.

-- ── payment_methods ────────────────────────────────────────────────────────
-- is_cash = 1 → suma al efectivo esperado del cierre de caja.
CREATE TABLE payment_methods (
  key           TEXT PRIMARY KEY CHECK (key GLOB '[a-z]*' AND key NOT GLOB '*[^a-z0-9_]*'),
  label         TEXT NOT NULL,
  is_cash       INTEGER NOT NULL DEFAULT 0 CHECK (is_cash IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

-- ── customers: CRM básico ──────────────────────────────────────────────────
-- document_number = DNI/RUC opcional (sale en la nota de venta).
CREATE TABLE customers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL CHECK (length(trim(name)) > 0),
  phone           TEXT NOT NULL DEFAULT '',
  document_number TEXT NOT NULL DEFAULT '',
  organization    TEXT NOT NULL DEFAULT '',
  type            TEXT NOT NULL DEFAULT 'persona'
                    CHECK (type IN ('persona', 'empresa', 'colegio', 'equipo')),
  notes           TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_customers_phone ON customers(phone);
CREATE INDEX idx_customers_name ON customers(name);

-- ── cash_sessions: una caja abierta POR PUESTO ─────────────────────────────
-- expected/counted/snapshot se llenan al cerrar. El snapshot congela el
-- cierre (anular una venta después no lo cambia).
CREATE TABLE cash_sessions (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  location_id         INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  opened_at           TEXT NOT NULL DEFAULT (datetime('now')),
  opened_by           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  opening_cash_cents  INTEGER NOT NULL DEFAULT 0 CHECK (opening_cash_cents >= 0),
  closed_at           TEXT,
  closed_by           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  counted_cash_cents  INTEGER CHECK (counted_cash_cents IS NULL OR counted_cash_cents >= 0),
  expected_cash_cents INTEGER CHECK (expected_cash_cents IS NULL OR expected_cash_cents >= 0),
  notes               TEXT NOT NULL DEFAULT '',
  close_snapshot_json TEXT CHECK (close_snapshot_json IS NULL OR json_valid(close_snapshot_json)),
  CHECK (closed_at IS NOT NULL OR (counted_cash_cents IS NULL AND close_snapshot_json IS NULL))
);

-- Garantizado por la DB: dos celulares del mismo puesto no abren dos cajas.
CREATE UNIQUE INDEX idx_cash_sessions_one_open_per_location
  ON cash_sessions(location_id) WHERE closed_at IS NULL;
CREATE INDEX idx_cash_sessions_location ON cash_sessions(location_id, opened_at);
CREATE INDEX idx_cash_sessions_opened_by ON cash_sessions(opened_by);
CREATE INDEX idx_cash_sessions_closed_by ON cash_sessions(closed_by);

-- ── sales: no se borran, se anulan ─────────────────────────────────────────
-- location_id = el de la caja (la API lo copia de cash_sessions en el mismo
-- INSERT … SELECT). receipt_number = formatReceiptNumber(series, seq) de
-- shared/receipt.ts ('NV01-00000123'); el CHECK garantiza que coincidan.
-- list_total_cents = Σ precio de lista × cantidad; total_cents = Σ precio real.
-- Descuento por regateo = list_total_cents − total_cents (puede ser negativo
-- si se cobró por encima de lista). client_uuid UNIQUE = idempotencia.
CREATE TABLE sales (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  location_id         INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  session_id          INTEGER NOT NULL REFERENCES cash_sessions(id) ON DELETE RESTRICT,
  receipt_series      TEXT NOT NULL,
  receipt_seq         INTEGER NOT NULL CHECK (receipt_seq > 0),
  receipt_number      TEXT NOT NULL UNIQUE,
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  created_by          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_id         INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  customer_name       TEXT NOT NULL DEFAULT '',
  customer_document   TEXT NOT NULL DEFAULT '',
  list_total_cents    INTEGER NOT NULL CHECK (list_total_cents >= 0),
  total_cents         INTEGER NOT NULL CHECK (total_cents >= 0),
  payment_method      TEXT NOT NULL REFERENCES payment_methods(key) ON DELETE RESTRICT,
  cash_received_cents INTEGER CHECK (cash_received_cents IS NULL OR cash_received_cents >= total_cents),
  note                TEXT NOT NULL DEFAULT '',
  client_uuid         TEXT NOT NULL UNIQUE,
  voided_at           TEXT,
  voided_by           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  void_reason         TEXT,
  UNIQUE (receipt_series, receipt_seq),
  CHECK (receipt_number = receipt_series || '-' || printf('%08d', receipt_seq)),
  CHECK (
    (voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
    OR (voided_at IS NOT NULL AND void_reason IS NOT NULL)
  )
);

CREATE INDEX idx_sales_location_created ON sales(location_id, created_at);
CREATE INDEX idx_sales_session ON sales(session_id);
CREATE INDEX idx_sales_created ON sales(created_at);
CREATE INDEX idx_sales_created_by ON sales(created_by);
CREATE INDEX idx_sales_customer ON sales(customer_id);
CREATE INDEX idx_sales_payment_method ON sales(payment_method);
CREATE INDEX idx_sales_voided_by ON sales(voided_by);

-- Avanza el correlativo del puesto en la MISMA transacción que la venta. La
-- API toma receipt_seq = locations.receipt_next_number en el INSERT … SELECT.
CREATE TRIGGER trg_sales_advance_receipt AFTER INSERT ON sales
BEGIN
  UPDATE locations
     SET receipt_next_number = NEW.receipt_seq + 1
   WHERE id = NEW.location_id AND receipt_next_number <= NEW.receipt_seq;
END;

-- Línea de venta: variante de producto, servicio o línea libre ('custom', sin
-- stock). Snapshot de descripción/variante/opciones: el catálogo puede
-- cambiar. list_unit_price_cents = precio de lista con escala (+ recargos);
-- unit_price_cents = precio REAL cobrado (regateo). En 'custom' son iguales.
-- options_json = SelectedServiceOption[] (shared/pricing.ts) en servicios.
CREATE TABLE sale_items (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id               INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  line_kind             TEXT NOT NULL CHECK (line_kind IN ('product', 'service', 'custom')),
  variant_id            INTEGER REFERENCES product_variants(id) ON DELETE RESTRICT,
  service_id            INTEGER REFERENCES services(id) ON DELETE RESTRICT,
  description           TEXT NOT NULL CHECK (length(trim(description)) > 0),
  variant_label         TEXT NOT NULL DEFAULT '',
  options_json          TEXT CHECK (options_json IS NULL OR (json_valid(options_json) AND json_type(options_json) = 'array')),
  note                  TEXT NOT NULL DEFAULT '',
  quantity              INTEGER NOT NULL CHECK (quantity > 0),
  list_unit_price_cents INTEGER NOT NULL CHECK (list_unit_price_cents >= 0),
  unit_price_cents      INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents      INTEGER NOT NULL,
  CHECK (line_total_cents = unit_price_cents * quantity),
  CHECK (
    (line_kind = 'product' AND variant_id IS NOT NULL AND service_id IS NULL)
    OR (line_kind = 'service' AND service_id IS NOT NULL AND variant_id IS NULL)
    OR (line_kind = 'custom' AND variant_id IS NULL AND service_id IS NULL)
  )
);

CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX idx_sale_items_variant ON sale_items(variant_id);
CREATE INDEX idx_sale_items_service ON sale_items(service_id);

-- ── quote → order, orders (pedidos con abonos) ─────────────────────────────
-- code = formatOrderCode(number) de shared/orders.ts ('PED-000045').
-- total_cents = Σ order_items.line_total_cents (lo recalcula la API).
-- Saldo = total_cents − Σ order_payments.amount_cents no anulados (derivado,
-- nunca guardado). El stock de las líneas de producto se descuenta al pasar
-- a 'delivered' (movimientos 'order_delivery' en el mismo batch).
CREATE TABLE orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  number           INTEGER NOT NULL UNIQUE CHECK (number > 0),
  code             TEXT NOT NULL UNIQUE,
  location_id      INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  customer_id      INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  customer_name    TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  customer_phone   TEXT NOT NULL DEFAULT '',
  quote_id         INTEGER REFERENCES quotes(id) ON DELETE SET NULL,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'in_production', 'ready', 'delivered', 'cancelled')),
  list_total_cents INTEGER NOT NULL CHECK (list_total_cents >= 0),
  total_cents      INTEGER NOT NULL CHECK (total_cents >= 0),
  due_date         TEXT CHECK (due_date IS NULL OR due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  notes            TEXT NOT NULL DEFAULT '',
  client_uuid      TEXT NOT NULL UNIQUE,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  created_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  delivered_at     TEXT,
  delivered_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  cancelled_at     TEXT,
  cancelled_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  cancel_reason    TEXT,
  CHECK (code = 'PED-' || printf('%06d', number)),
  CHECK ((status = 'delivered') = (delivered_at IS NOT NULL)),
  CHECK (
    (status = 'cancelled' AND cancelled_at IS NOT NULL AND cancel_reason IS NOT NULL)
    OR (status <> 'cancelled' AND cancelled_at IS NULL AND cancel_reason IS NULL)
  )
);

CREATE INDEX idx_orders_location_status ON orders(location_id, status);
CREATE INDEX idx_orders_status_due ON orders(status, due_date);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_quote ON orders(quote_id);
CREATE INDEX idx_orders_created ON orders(created_at);
CREATE INDEX idx_orders_created_by ON orders(created_by);
CREATE INDEX idx_orders_delivered_by ON orders(delivered_by);
CREATE INDEX idx_orders_cancelled_by ON orders(cancelled_by);

-- Mismas columnas y reglas que sale_items.
CREATE TABLE order_items (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id              INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  line_kind             TEXT NOT NULL CHECK (line_kind IN ('product', 'service', 'custom')),
  variant_id            INTEGER REFERENCES product_variants(id) ON DELETE RESTRICT,
  service_id            INTEGER REFERENCES services(id) ON DELETE RESTRICT,
  description           TEXT NOT NULL CHECK (length(trim(description)) > 0),
  variant_label         TEXT NOT NULL DEFAULT '',
  options_json          TEXT CHECK (options_json IS NULL OR (json_valid(options_json) AND json_type(options_json) = 'array')),
  note                  TEXT NOT NULL DEFAULT '',
  quantity              INTEGER NOT NULL CHECK (quantity > 0),
  list_unit_price_cents INTEGER NOT NULL CHECK (list_unit_price_cents >= 0),
  unit_price_cents      INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents      INTEGER NOT NULL,
  CHECK (line_total_cents = unit_price_cents * quantity),
  CHECK (
    (line_kind = 'product' AND variant_id IS NOT NULL AND service_id IS NULL)
    OR (line_kind = 'service' AND service_id IS NOT NULL AND variant_id IS NULL)
    OR (line_kind = 'custom' AND variant_id IS NULL AND service_id IS NULL)
  )
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_variant ON order_items(variant_id);
CREATE INDEX idx_order_items_service ON order_items(service_id);

-- Abonos (adelanto + pagos parciales). location_id = puesto donde se cobró
-- (puede ser distinto al del pedido). cash_session_id obligatorio si el
-- método es efectivo (lo exige la API) para que cuadre la caja. Se anulan,
-- no se borran. Σ abonos no anulados ≤ total del pedido (API).
CREATE TABLE order_payments (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id        INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  location_id     INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  cash_session_id INTEGER REFERENCES cash_sessions(id) ON DELETE RESTRICT,
  amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
  payment_method  TEXT NOT NULL REFERENCES payment_methods(key) ON DELETE RESTRICT,
  note            TEXT NOT NULL DEFAULT '',
  client_uuid     TEXT NOT NULL UNIQUE,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  voided_at       TEXT,
  voided_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  void_reason     TEXT,
  CHECK (
    (voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
    OR (voided_at IS NOT NULL AND void_reason IS NOT NULL)
  )
);

CREATE INDEX idx_order_payments_order ON order_payments(order_id);
CREATE INDEX idx_order_payments_location_created ON order_payments(location_id, created_at);
CREATE INDEX idx_order_payments_session ON order_payments(cash_session_id);
CREATE INDEX idx_order_payments_method ON order_payments(payment_method);
CREATE INDEX idx_order_payments_created_by ON order_payments(created_by);
CREATE INDEX idx_order_payments_voided_by ON order_payments(voided_by);

-- ── inventario: libro mayor append-only + cache de niveles ─────────────────
-- El stock SOLO se mueve insertando movimientos. Signo por tipo (CHECK):
--   +: production, sale_void, transfer_in, return     −: sale, transfer_out, order_delivery
--   ±: adjustment (conteo físico; nota obligatoria)
-- Se PERMITE stock negativo: vender nunca se bloquea por stock (el vendedor
-- no puede esperar a que alguien cargue la producción). Los negativos se
-- reportan como alerta para corregir con un ajuste.
-- user_id RESTRICT: un usuario con historial se desactiva (is_active = 0), no se borra.
CREATE TABLE inventory_movements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  variant_id  INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  qty_delta   INTEGER NOT NULL CHECK (qty_delta <> 0),
  type        TEXT NOT NULL CHECK (type IN (
                'production', 'sale', 'sale_void', 'transfer_out', 'transfer_in',
                'adjustment', 'order_delivery', 'return')),
  sale_id     INTEGER REFERENCES sales(id) ON DELETE RESTRICT,
  order_id    INTEGER REFERENCES orders(id) ON DELETE RESTRICT,
  transfer_id TEXT,
  note        TEXT NOT NULL DEFAULT '',
  user_id     INTEGER REFERENCES users(id) ON DELETE RESTRICT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (
    (type IN ('production', 'sale_void', 'transfer_in', 'return') AND qty_delta > 0)
    OR (type IN ('sale', 'transfer_out', 'order_delivery') AND qty_delta < 0)
    OR type = 'adjustment'
  ),
  CHECK (type NOT IN ('sale', 'sale_void') OR sale_id IS NOT NULL),
  CHECK (type <> 'order_delivery' OR order_id IS NOT NULL),
  CHECK ((type IN ('transfer_out', 'transfer_in')) = (transfer_id IS NOT NULL)),
  CHECK (type <> 'adjustment' OR length(trim(note)) > 0)
);

CREATE INDEX idx_movements_variant_location ON inventory_movements(variant_id, location_id, created_at);
CREATE INDEX idx_movements_location_created ON inventory_movements(location_id, created_at);
CREATE INDEX idx_movements_sale ON inventory_movements(sale_id);
CREATE INDEX idx_movements_order ON inventory_movements(order_id);
CREATE INDEX idx_movements_transfer ON inventory_movements(transfer_id);
CREATE INDEX idx_movements_user ON inventory_movements(user_id);

-- Cache: stock actual por variante × puesto. La mantiene SOLO el trigger de
-- abajo (misma transacción que el movimiento). La API nunca la escribe.
-- Invariante: quantity = Σ qty_delta de sus movimientos.
CREATE TABLE inventory_levels (
  variant_id  INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (variant_id, location_id)
);

CREATE INDEX idx_levels_location ON inventory_levels(location_id);

CREATE TRIGGER trg_inventory_movements_apply AFTER INSERT ON inventory_movements
BEGIN
  INSERT INTO inventory_levels (variant_id, location_id, quantity, updated_at)
  VALUES (NEW.variant_id, NEW.location_id, NEW.qty_delta, datetime('now'))
  ON CONFLICT (variant_id, location_id)
  DO UPDATE SET quantity = inventory_levels.quantity + excluded.quantity,
                updated_at = excluded.updated_at;
END;

CREATE TRIGGER trg_inventory_movements_no_update BEFORE UPDATE ON inventory_movements
BEGIN
  SELECT RAISE(ABORT, 'inventory_movements es append-only: registra un movimiento nuevo');
END;

CREATE TRIGGER trg_inventory_movements_no_delete BEFORE DELETE ON inventory_movements
BEGIN
  SELECT RAISE(ABORT, 'inventory_movements es append-only: registra un movimiento nuevo');
END;

-- ── expense_categories ─────────────────────────────────────────────────────
-- Dos niveles vía parent_id. El índice parcial cubre la unicidad de raíces
-- (en SQLite los NULL de UNIQUE(parent_id, name) son distintos entre sí).
CREATE TABLE expense_categories (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL CHECK (length(trim(name)) > 0),
  parent_id INTEGER REFERENCES expense_categories(id) ON DELETE RESTRICT,
  color     TEXT CHECK (color IS NULL OR (length(color) = 7 AND color GLOB '#*' AND substr(color, 2) NOT GLOB '*[^0-9a-fA-F]*')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  UNIQUE (parent_id, name)
);

CREATE UNIQUE INDEX idx_expcat_root_name ON expense_categories(name) WHERE parent_id IS NULL;
CREATE INDEX idx_expcat_parent ON expense_categories(parent_id);

-- ── expenses: borrado lógico ───────────────────────────────────────────────
-- date = día LOCAL de Lima 'YYYY-MM-DD'. location_id NULL = gasto general del
-- negocio (no de un puesto). paid_from_register = salió del efectivo de la
-- caja abierta (session_id) y descuenta del esperado.
CREATE TABLE expenses (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  date               TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  amount_cents       INTEGER NOT NULL CHECK (amount_cents > 0),
  category_id        INTEGER NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
  location_id        INTEGER REFERENCES locations(id) ON DELETE RESTRICT,
  description        TEXT NOT NULL DEFAULT '',
  payment_method     TEXT NOT NULL REFERENCES payment_methods(key) ON DELETE RESTRICT,
  paid_from_register INTEGER NOT NULL DEFAULT 0 CHECK (paid_from_register IN (0, 1)),
  session_id         INTEGER REFERENCES cash_sessions(id) ON DELETE RESTRICT,
  created_by         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at         TEXT,
  CHECK (paid_from_register = 0 OR session_id IS NOT NULL)
);

CREATE INDEX idx_expenses_date ON expenses(date);
CREATE INDEX idx_expenses_category ON expenses(category_id);
CREATE INDEX idx_expenses_location ON expenses(location_id, date);
CREATE INDEX idx_expenses_session ON expenses(session_id);
CREATE INDEX idx_expenses_payment_method ON expenses(payment_method);
CREATE INDEX idx_expenses_created_by ON expenses(created_by);
