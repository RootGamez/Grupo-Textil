-- Datos de EJEMPLO para desarrollo local (NO son precios ni productos reales).
-- Requiere las migraciones 0001..0003 aplicadas (puestos, métodos de pago,
-- telas y categorías de gasto vienen de 0003_reference_data.sql).
--   pnpm --filter @fa/api db:seed:local
-- Los usuarios no se siembran: se crean con el script create-owner.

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
INSERT INTO products (category_id, slug, name, description, is_featured, display_order)
SELECT c.id, p.slug, p.name, p.description, p.featured, p.ord
  FROM (
    SELECT 'polos' AS cat, 'polo-cuello-redondo' AS slug, 'Polo cuello redondo' AS name,
           'Polo de jersey 20/1, 100% algodón. Ideal para estampar o bordar.' AS description, 1 AS featured, 1 AS ord
    UNION ALL SELECT 'polos', 'polo-pique', 'Polo piqué con cuello',
           'Polo tipo camisa en tela piqué, perfecto para uniformes de empresa.', 0, 2
    UNION ALL SELECT 'buzos-y-casacas', 'buzo-deportivo', 'Buzo deportivo',
           'Conjunto de casaca y pantalón en French Terry.', 1, 1
    UNION ALL SELECT 'ropa-deportiva', 'short-deportivo', 'Short deportivo',
           'Short de tela técnica, liviano y de secado rápido.', 0, 1
  ) AS p
  JOIN categories c ON c.slug = p.cat;

-- Escalas: 1 = precio por menor; el resto, por mayor.
INSERT INTO price_tiers (product_id, min_qty, unit_price_cents)
SELECT pr.id, t.min_qty, t.cents
  FROM (
    SELECT 'polo-cuello-redondo' AS slug, 1 AS min_qty, 2500 AS cents
    UNION ALL SELECT 'polo-cuello-redondo', 12, 2000
    UNION ALL SELECT 'polo-cuello-redondo', 50, 1700
    UNION ALL SELECT 'polo-pique', 1, 3500
    UNION ALL SELECT 'polo-pique', 12, 3000
    UNION ALL SELECT 'buzo-deportivo', 1, 6500
    UNION ALL SELECT 'buzo-deportivo', 12, 5800
    UNION ALL SELECT 'buzo-deportivo', 50, 5200
    UNION ALL SELECT 'short-deportivo', 1, 2000
    UNION ALL SELECT 'short-deportivo', 12, 1700
  ) AS t
  JOIN products pr ON pr.slug = t.slug;

-- Variantes talla × color (sku de ejemplo: PREFIJO-TALLA-COLOR).
INSERT INTO product_variants (product_id, size, color, sku, display_order)
SELECT pr.id, s.size, c.color, pfx.prefix || '-' || s.size || '-' || c.code, s.ord * 10 + c.ord
  FROM (
    SELECT 'polo-cuello-redondo' AS slug, 'POL' AS prefix
    UNION ALL SELECT 'polo-pique', 'PIQ'
    UNION ALL SELECT 'buzo-deportivo', 'BUZ'
    UNION ALL SELECT 'short-deportivo', 'SHO'
  ) AS pfx
  JOIN products pr ON pr.slug = pfx.slug
  CROSS JOIN (
    SELECT 'S' AS size, 1 AS ord UNION ALL SELECT 'M', 2 UNION ALL SELECT 'L', 3 UNION ALL SELECT 'XL', 4
  ) AS s
  CROSS JOIN (
    SELECT 'Blanco' AS color, 'BLA' AS code, 1 AS ord
    UNION ALL SELECT 'Negro', 'NEG', 2
    UNION ALL SELECT 'Azul marino', 'AZM', 3
  ) AS c;

-- ── Servicios ──────────────────────────────────────────────────────────────
INSERT INTO services (category_id, slug, name, description, show_price_on_web, display_order)
SELECT c.id, s.slug, s.name, s.description, s.show_price, s.ord
  FROM (
    SELECT 'bordados' AS cat, 'bordado-computarizado' AS slug, 'Bordado computarizado' AS name,
           'Bordado de logos y nombres en prendas, gorras y accesorios.' AS description, 1 AS show_price, 1 AS ord
    UNION ALL SELECT 'sublimados', 'sublimado-localizado', 'Sublimado localizado',
           'Diseño a todo color sobre prendas de poliéster.', 1, 1
    UNION ALL SELECT 'estampados', 'estampado-textil', 'Estampado textil',
           'Logotipos, nombres e ilustraciones con distintas técnicas.', 1, 1
    UNION ALL SELECT 'confeccion-deportiva', 'uniforme-deportivo', 'Uniforme deportivo a medida',
           'Confección de polos, shorts y conjuntos para equipos. Precio según diseño.', 0, 1
  ) AS s
  JOIN categories c ON c.slug = s.cat;

INSERT INTO service_price_tiers (service_id, min_qty, unit_price_cents)
SELECT sv.id, t.min_qty, t.cents
  FROM (
    SELECT 'bordado-computarizado' AS slug, 1 AS min_qty, 800 AS cents
    UNION ALL SELECT 'bordado-computarizado', 12, 600
    UNION ALL SELECT 'bordado-computarizado', 50, 450
    UNION ALL SELECT 'sublimado-localizado', 1, 1200
    UNION ALL SELECT 'sublimado-localizado', 12, 900
    UNION ALL SELECT 'estampado-textil', 1, 700
    UNION ALL SELECT 'estampado-textil', 12, 500
    UNION ALL SELECT 'estampado-textil', 50, 350
    UNION ALL SELECT 'uniforme-deportivo', 1, 6000
    UNION ALL SELECT 'uniforme-deportivo', 12, 4500
  ) AS t
  JOIN services sv ON sv.slug = t.slug;

INSERT INTO service_option_groups (service_id, name, selection, is_required, display_order)
SELECT sv.id, g.name, g.selection, g.required, g.ord
  FROM (
    SELECT 'bordado-computarizado' AS slug, 'Tamaño' AS name, 'single' AS selection, 1 AS required, 1 AS ord
    UNION ALL SELECT 'bordado-computarizado', 'Ubicación', 'multiple', 1, 2
    UNION ALL SELECT 'bordado-computarizado', 'Técnica', 'single', 0, 3
    UNION ALL SELECT 'sublimado-localizado', 'Tamaño', 'single', 1, 1
    UNION ALL SELECT 'estampado-textil', 'Técnica', 'single', 1, 1
    UNION ALL SELECT 'estampado-textil', 'Tamaño', 'single', 1, 2
  ) AS g
  JOIN services sv ON sv.slug = g.slug;

INSERT INTO service_options (group_id, label, surcharge_cents, display_order)
SELECT g.id, o.label, o.cents, o.ord
  FROM (
    SELECT 'bordado-computarizado' AS slug, 'Tamaño' AS grp, 'Pequeño (hasta 8 cm)' AS label, 0 AS cents, 1 AS ord
    UNION ALL SELECT 'bordado-computarizado', 'Tamaño', 'Mediano (hasta 15 cm)', 300, 2
    UNION ALL SELECT 'bordado-computarizado', 'Tamaño', 'Grande (hasta 25 cm)', 700, 3
    UNION ALL SELECT 'bordado-computarizado', 'Ubicación', 'Pecho', 0, 1
    UNION ALL SELECT 'bordado-computarizado', 'Ubicación', 'Espalda', 200, 2
    UNION ALL SELECT 'bordado-computarizado', 'Ubicación', 'Manga', 100, 3
    UNION ALL SELECT 'bordado-computarizado', 'Técnica', 'Plano y satinado', 0, 1
    UNION ALL SELECT 'bordado-computarizado', 'Técnica', '3D / alto relieve', 400, 2
    UNION ALL SELECT 'sublimado-localizado', 'Tamaño', 'A4', 0, 1
    UNION ALL SELECT 'sublimado-localizado', 'Tamaño', 'A3', 500, 2
    UNION ALL SELECT 'estampado-textil', 'Técnica', 'DTF textil', 0, 1
    UNION ALL SELECT 'estampado-textil', 'Técnica', 'Vinil textil', 100, 2
    UNION ALL SELECT 'estampado-textil', 'Técnica', 'Plastisol', 200, 3
    UNION ALL SELECT 'estampado-textil', 'Tamaño', 'Logo (hasta 10 cm)', 0, 1
    UNION ALL SELECT 'estampado-textil', 'Tamaño', 'A4', 300, 2
    UNION ALL SELECT 'estampado-textil', 'Tamaño', 'A3', 600, 3
  ) AS o
  JOIN services sv ON sv.slug = o.slug
  JOIN service_option_groups g ON g.service_id = sv.id AND g.name = o.grp;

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
