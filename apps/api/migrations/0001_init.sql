-- F&A Grupo Textil — esquema base: personas, puestos, catálogo y web.
-- Contrato completo en docs/DOMAIN.md. Reglas transversales:
--   · Dinero SIEMPRE en céntimos INTEGER (`*_cents`). Nunca REAL.
--   · Timestamps UTC con datetime('now') ("YYYY-MM-DD HH:MM:SS"). El "día"
--     de Lima (UTC-5 fijo) se calcula al leer: date(created_at, '-5 hours').
--   · Booleans 0/1 con CHECK. Índice en cada FK.
--   · Lo que tiene historial (variantes, servicios, puestos) NO se borra: se
--     desactiva (is_active = 0). Las FK desde ventas/movimientos son RESTRICT.
-- D1 limita los patrones GLOB/LIKE a 50 bytes: los CHECK de formato se parten.

-- ── locations: los puestos de venta ─────────────────────────────────────────
-- kind es una PISTA para el POS (qué pestañas mostrar), no una restricción:
-- 'retail' = solo ropa, 'services' = servicios, 'mixed' = ambos.
-- receipt_series ('NV01') + receipt_next_number = correlativo de la nota de
-- venta del puesto. El número se toma y se incrementa en el MISMO batch que
-- crea la venta (ver docs/DOMAIN.md → "Nota de venta").
CREATE TABLE locations (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  slug                TEXT NOT NULL UNIQUE
                        CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  name                TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind                TEXT NOT NULL CHECK (kind IN ('retail', 'services', 'mixed')),
  address             TEXT NOT NULL DEFAULT '',
  phone               TEXT NOT NULL DEFAULT '',
  receipt_series      TEXT NOT NULL UNIQUE
                        CHECK (length(receipt_series) = 4 AND receipt_series NOT GLOB '*[^A-Z0-9]*'),
  receipt_next_number INTEGER NOT NULL DEFAULT 1 CHECK (receipt_next_number > 0),
  display_order       INTEGER NOT NULL DEFAULT 0,
  is_active           INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── users (staff) ──────────────────────────────────────────────────────────
-- owner: todo + gestión de usuarios. admin: todo el negocio. seller: POS de
-- SU puesto (location_id obligatorio). token_version invalida JWT viejos.
-- location_id RESTRICT: no se borra un puesto con vendedores asignados.
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'seller')),
  location_id   INTEGER REFERENCES locations(id) ON DELETE RESTRICT,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  token_version INTEGER NOT NULL DEFAULT 0,
  last_login_at TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (role <> 'seller' OR location_id IS NOT NULL)
);

CREATE INDEX idx_users_location ON users(location_id);

-- Tokens de recuperación de contraseña. De un solo uso y vida corta: solo se
-- guarda el hash SHA-256, nunca el token crudo.
CREATE TABLE password_reset_tokens (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_reset_tokens_user ON password_reset_tokens(user_id);

-- ── categories ─────────────────────────────────────────────────────────────
-- kind separa el árbol de productos (ropa) del de servicios (bordado…). Un
-- producto solo va en categoría 'product' y un servicio en 'service' (lo
-- valida la API: SQLite no tiene CHECK entre tablas).
CREATE TABLE categories (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  kind             TEXT NOT NULL CHECK (kind IN ('product', 'service')),
  slug             TEXT NOT NULL UNIQUE
                     CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description      TEXT NOT NULL DEFAULT '',
  display_order    INTEGER NOT NULL DEFAULT 0,
  banner_image_key TEXT,
  is_active        INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_categories_kind ON categories(kind, display_order);

-- ── products ───────────────────────────────────────────────────────────────
-- show_price_on_web = 0 → la web muestra "A consultar" y el cotizador deja la
-- línea sin precio. category_id RESTRICT: no se borra una categoría con productos.
CREATE TABLE products (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id       INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug              TEXT NOT NULL UNIQUE
                      CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  name              TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description       TEXT NOT NULL DEFAULT '',
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_featured       INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  show_price_on_web INTEGER NOT NULL DEFAULT 1 CHECK (show_price_on_web IN (0, 1)),
  display_order     INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_products_category ON products(category_id, display_order);

-- Variante = talla × color, la unidad que tiene stock. '' = "única" (un
-- producto sin tallas tiene UNA variante ('', '')). sku opcional pero único.
-- CASCADE desde products, pero sale_items/order_items/inventory_movements
-- apuntan a la variante con RESTRICT → un producto con historial no se puede
-- borrar (se desactiva).
CREATE TABLE product_variants (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size          TEXT NOT NULL DEFAULT '',
  color         TEXT NOT NULL DEFAULT '',
  sku           TEXT UNIQUE CHECK (sku IS NULL OR length(trim(sku)) > 0),
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, size, color)
);

CREATE INDEX idx_variants_product ON product_variants(product_id);

-- Media en R2 (claves bajo products/). La portada es la de menor display_order.
CREATE TABLE product_media (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('image', 'video')),
  r2_key        TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_product_media_product ON product_media(product_id, display_order);

-- Escalas de precio (menor/mayor). Invariante (API + Zod): si un producto
-- tiene escalas, existe la de min_qty = 1 (precio por menor) y el precio
-- unitario no sube al subir la cantidad. Se reemplazan completas (DELETE +
-- INSERT en un batch). Por producto, no por variante.
CREATE TABLE price_tiers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id       INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  min_qty          INTEGER NOT NULL CHECK (min_qty >= 1),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents > 0),
  UNIQUE (product_id, min_qty)
);

CREATE INDEX idx_price_tiers_product ON price_tiers(product_id);

-- ── services (bordado, sublimado, estampado, confección) ───────────────────
-- Precio unitario = escala(cantidad) + Σ recargos de las opciones elegidas.
CREATE TABLE services (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id       INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug              TEXT NOT NULL UNIQUE
                      CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  name              TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description       TEXT NOT NULL DEFAULT '',
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_featured       INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  show_price_on_web INTEGER NOT NULL DEFAULT 1 CHECK (show_price_on_web IN (0, 1)),
  display_order     INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_services_category ON services(category_id, display_order);

-- Misma forma e invariantes que price_tiers.
CREATE TABLE service_price_tiers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id       INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  min_qty          INTEGER NOT NULL CHECK (min_qty >= 1),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents > 0),
  UNIQUE (service_id, min_qty)
);

CREATE INDEX idx_service_tiers_service ON service_price_tiers(service_id);

-- Grupos de opciones de un servicio ("Técnica", "Tamaño", "Ubicación" u otro
-- libre). selection 'single' = elige a lo más una; 'multiple' = varias (ej.
-- pecho + espalda). is_required = hay que elegir al menos una.
CREATE TABLE service_option_groups (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id    INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  name          TEXT NOT NULL CHECK (length(trim(name)) > 0),
  selection     TEXT NOT NULL DEFAULT 'single' CHECK (selection IN ('single', 'multiple')),
  is_required   INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (service_id, name)
);

CREATE INDEX idx_option_groups_service ON service_option_groups(service_id, display_order);

-- Opción con recargo POR UNIDAD (0 = sin recargo, solo describe).
CREATE TABLE service_options (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id        INTEGER NOT NULL REFERENCES service_option_groups(id) ON DELETE CASCADE,
  label           TEXT NOT NULL CHECK (length(trim(label)) > 0),
  surcharge_cents INTEGER NOT NULL DEFAULT 0 CHECK (surcharge_cents >= 0),
  display_order   INTEGER NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  UNIQUE (group_id, label)
);

CREATE INDEX idx_service_options_group ON service_options(group_id, display_order);

CREATE TABLE service_media (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id    INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('image', 'video')),
  r2_key        TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_service_media_service ON service_media(service_id, display_order);

-- ── fabrics: catálogo de telas (solo exhibición en v1) ─────────────────────
CREATE TABLE fabrics (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  weight_label  TEXT NOT NULL DEFAULT '',
  description   TEXT NOT NULL DEFAULT '',
  image_key     TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── web: WhatsApp, cotizaciones y eventos ──────────────────────────────────
-- Singleton (id = 1). message_template = encabezado del mensaje de
-- cotización; admite [cliente] y [codigo] (ver shared/whatsapp.ts).
CREATE TABLE whatsapp_config (
  id               INTEGER PRIMARY KEY CHECK (id = 1),
  phone_number     TEXT NOT NULL,
  message_template TEXT NOT NULL,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cotización enviada desde la web. items_json = líneas YA recalculadas por la
-- API (EstimatedQuoteLine[] de shared/pricing.ts), no lo que mandó el cliente.
-- status lo mueve el CMS para medir conversión.
CREATE TABLE quotes (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  code                  TEXT NOT NULL UNIQUE,
  customer_name         TEXT NOT NULL DEFAULT '',
  phone                 TEXT NOT NULL DEFAULT '',
  note                  TEXT NOT NULL DEFAULT '',
  items_json            TEXT NOT NULL CHECK (json_valid(items_json) AND json_type(items_json) = 'array'),
  estimated_total_cents INTEGER NOT NULL CHECK (estimated_total_cents >= 0),
  has_unpriced_lines    INTEGER NOT NULL DEFAULT 0 CHECK (has_unpriced_lines IN (0, 1)),
  status                TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'won', 'lost')),
  created_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_quotes_created ON quotes(created_at);
CREATE INDEX idx_quotes_status ON quotes(status);

-- Analítica liviana: vista de ficha o clic en "cotizar". Exactamente uno de
-- product_id / service_id.
CREATE TABLE events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('view', 'quote_click')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((product_id IS NULL) <> (service_id IS NULL))
);

CREATE INDEX idx_events_product ON events(product_id, created_at);
CREATE INDEX idx_events_service ON events(service_id, created_at);
CREATE INDEX idx_events_created ON events(created_at);
