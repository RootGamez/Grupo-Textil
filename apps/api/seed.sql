-- Datos de EJEMPLO para desarrollo local (NO son precios ni productos reales).
-- Requiere las migraciones 0001..0003 aplicadas (puestos, métodos de pago,
-- telas y categorías de gasto vienen de 0003_reference_data.sql).
--   pnpm --filter @fa/api db:seed:local
-- Los usuarios no se siembran: se crean con el script create-owner.
--
-- Nota D1: se usan listas `WITH x(...) AS (VALUES ...)` en vez de cadenas de
-- `UNION ALL SELECT`, porque D1 limita los términos de un SELECT compuesto
-- ("too many terms in compound SELECT").

-- ── Categorías ─────────────────────────────────────────────────────────────
INSERT INTO categories (kind, slug, name, description, display_order) VALUES
  ('product', 'polos',                'Polos',                'Polos de algodón para uso diario, promociones y uniformes.', 1),
  ('product', 'buzos-y-casacas',      'Buzos y casacas',      'Prendas abrigadoras para colegios, equipos y empresas.',     2),
  ('product', 'ropa-deportiva',       'Ropa deportiva',       'Shorts, polos y conjuntos para entrenar.',                    3),
  ('service', 'bordados',             'Bordados',             'Acabados para prendas, uniformes, gorras y accesorios.',      1),
  ('service', 'sublimados',           'Sublimados',           'Diseños a color para prendas y artículos compatibles.',       2),
  ('service', 'estampados',           'Estampados',           'Aplicación de logotipos, nombres e ilustraciones.',           3),
  ('service', 'confeccion-deportiva', 'Confección deportiva', 'Prendas funcionales para equipos, empresas y grupos.',        4);

-- ── Productos ──────────────────────────────────────────────────────────────
WITH p(cat, slug, name, description, featured, ord) AS (VALUES
  ('polos', 'polo-cuello-redondo', 'Polo cuello redondo',
   'Polo de jersey 20/1, 100% algodón. Ideal para estampar o bordar.', 1, 1),
  ('polos', 'polo-pique', 'Polo piqué con cuello',
   'Polo tipo camisa en tela piqué, perfecto para uniformes de empresa.', 0, 2),
  ('buzos-y-casacas', 'buzo-deportivo', 'Buzo deportivo',
   'Conjunto de casaca y pantalón en French Terry.', 1, 1),
  ('ropa-deportiva', 'short-deportivo', 'Short deportivo',
   'Short de tela técnica, liviano y de secado rápido.', 0, 1)
)
INSERT INTO products (category_id, slug, name, description, is_featured, display_order)
SELECT c.id, p.slug, p.name, p.description, p.featured, p.ord
  FROM p JOIN categories c ON c.slug = p.cat;

-- Escalas: 1 = precio por menor; el resto, por mayor.
WITH t(slug, min_qty, cents) AS (VALUES
  ('polo-cuello-redondo', 1, 2500), ('polo-cuello-redondo', 12, 2000), ('polo-cuello-redondo', 50, 1700),
  ('polo-pique', 1, 3500), ('polo-pique', 12, 3000),
  ('buzo-deportivo', 1, 6500), ('buzo-deportivo', 12, 5800), ('buzo-deportivo', 50, 5200),
  ('short-deportivo', 1, 2000), ('short-deportivo', 12, 1700)
)
INSERT INTO price_tiers (product_id, min_qty, unit_price_cents)
SELECT pr.id, t.min_qty, t.cents
  FROM t JOIN products pr ON pr.slug = t.slug;

-- Variantes talla × color (sku de ejemplo: PREFIJO-TALLA-COLOR).
WITH
  pfx(slug, prefix) AS (VALUES
    ('polo-cuello-redondo', 'POL'), ('polo-pique', 'PIQ'), ('buzo-deportivo', 'BUZ'), ('short-deportivo', 'SHO')
  ),
  s(size, ord) AS (VALUES ('S', 1), ('M', 2), ('L', 3), ('XL', 4)),
  c(color, code, ord) AS (VALUES ('Blanco', 'BLA', 1), ('Negro', 'NEG', 2), ('Azul marino', 'AZM', 3))
INSERT INTO product_variants (product_id, size, color, sku, display_order)
SELECT pr.id, s.size, c.color, pfx.prefix || '-' || s.size || '-' || c.code, s.ord * 10 + c.ord
  FROM pfx
  JOIN products pr ON pr.slug = pfx.slug
  CROSS JOIN s
  CROSS JOIN c;

-- ── Servicios ──────────────────────────────────────────────────────────────
WITH s(cat, slug, name, description, show_price, ord) AS (VALUES
  ('bordados', 'bordado-computarizado', 'Bordado computarizado',
   'Bordado de logos y nombres en prendas, gorras y accesorios.', 1, 1),
  ('sublimados', 'sublimado-localizado', 'Sublimado localizado',
   'Diseño a todo color sobre prendas de poliéster.', 1, 1),
  ('estampados', 'estampado-textil', 'Estampado textil',
   'Logotipos, nombres e ilustraciones con distintas técnicas.', 1, 1),
  ('confeccion-deportiva', 'uniforme-deportivo', 'Uniforme deportivo a medida',
   'Confección de polos, shorts y conjuntos para equipos. Precio según diseño.', 0, 1)
)
INSERT INTO services (category_id, slug, name, description, show_price_on_web, display_order)
SELECT c.id, s.slug, s.name, s.description, s.show_price, s.ord
  FROM s JOIN categories c ON c.slug = s.cat;

WITH t(slug, min_qty, cents) AS (VALUES
  ('bordado-computarizado', 1, 800), ('bordado-computarizado', 12, 600), ('bordado-computarizado', 50, 450),
  ('sublimado-localizado', 1, 1200), ('sublimado-localizado', 12, 900),
  ('estampado-textil', 1, 700), ('estampado-textil', 12, 500), ('estampado-textil', 50, 350),
  ('uniforme-deportivo', 1, 6000), ('uniforme-deportivo', 12, 4500)
)
INSERT INTO service_price_tiers (service_id, min_qty, unit_price_cents)
SELECT sv.id, t.min_qty, t.cents
  FROM t JOIN services sv ON sv.slug = t.slug;

WITH g(slug, name, selection, required, ord) AS (VALUES
  ('bordado-computarizado', 'Tamaño', 'single', 1, 1),
  ('bordado-computarizado', 'Ubicación', 'multiple', 1, 2),
  ('bordado-computarizado', 'Técnica', 'single', 0, 3),
  ('sublimado-localizado', 'Tamaño', 'single', 1, 1),
  ('estampado-textil', 'Técnica', 'single', 1, 1),
  ('estampado-textil', 'Tamaño', 'single', 1, 2)
)
INSERT INTO service_option_groups (service_id, name, selection, is_required, display_order)
SELECT sv.id, g.name, g.selection, g.required, g.ord
  FROM g JOIN services sv ON sv.slug = g.slug;

WITH o(slug, grp, label, cents, ord) AS (VALUES
  ('bordado-computarizado', 'Tamaño', 'Pequeño (hasta 8 cm)', 0, 1),
  ('bordado-computarizado', 'Tamaño', 'Mediano (hasta 15 cm)', 300, 2),
  ('bordado-computarizado', 'Tamaño', 'Grande (hasta 25 cm)', 700, 3),
  ('bordado-computarizado', 'Ubicación', 'Pecho', 0, 1),
  ('bordado-computarizado', 'Ubicación', 'Espalda', 200, 2),
  ('bordado-computarizado', 'Ubicación', 'Manga', 100, 3),
  ('bordado-computarizado', 'Técnica', 'Plano y satinado', 0, 1),
  ('bordado-computarizado', 'Técnica', '3D / alto relieve', 400, 2),
  ('sublimado-localizado', 'Tamaño', 'A4', 0, 1),
  ('sublimado-localizado', 'Tamaño', 'A3', 500, 2),
  ('estampado-textil', 'Técnica', 'DTF textil', 0, 1),
  ('estampado-textil', 'Técnica', 'Vinil textil', 100, 2),
  ('estampado-textil', 'Técnica', 'Plastisol', 200, 3),
  ('estampado-textil', 'Tamaño', 'Logo (hasta 10 cm)', 0, 1),
  ('estampado-textil', 'Tamaño', 'A4', 300, 2),
  ('estampado-textil', 'Tamaño', 'A3', 600, 3)
)
INSERT INTO service_options (group_id, label, surcharge_cents, display_order)
SELECT grp.id, o.label, o.cents, o.ord
  FROM o
  JOIN services sv ON sv.slug = o.slug
  JOIN service_option_groups grp ON grp.service_id = sv.id AND grp.name = o.grp;

-- ── Cliente de ejemplo ─────────────────────────────────────────────────────
INSERT INTO customers (name, phone, organization, type, notes) VALUES
  ('Colegio de Ejemplo', '+51 900 000 001', 'I.E. Ejemplo', 'colegio', 'Cliente ficticio para pruebas.');

-- ── Stock inicial (ingreso de producción) ──────────────────────────────────
-- El trigger trg_inventory_movements_apply actualiza inventory_levels.
INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type, note)
SELECT v.id, l.id, CASE WHEN v.size IN ('M', 'L') THEN 10 ELSE 5 END, 'production', 'Stock inicial de ejemplo'
  FROM product_variants v
  JOIN products p ON p.id = v.product_id
  CROSS JOIN locations l
 WHERE l.slug IN ('pisco-comercial', 'san-clemente')
   AND p.slug IN ('polo-cuello-redondo', 'polo-pique', 'short-deportivo');
