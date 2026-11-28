-- Datos de referencia que el sistema NECESITA para funcionar en cualquier
-- entorno (también producción): métodos de pago (FK de ventas/abonos/gastos),
-- los 3 puestos (un vendedor no puede existir sin puesto), la fila única de
-- WhatsApp, categorías de gasto y el catálogo de telas del HTML legacy.
-- Todo es editable luego desde el CMS. El catálogo de EJEMPLO vive en seed.sql.

INSERT INTO payment_methods (key, label, is_cash, display_order) VALUES
  ('efectivo',      'Efectivo',      1, 1),
  ('yape',          'Yape',          0, 2),
  ('plin',          'Plin',          0, 3),
  ('transferencia', 'Transferencia', 0, 4),
  ('tarjeta',       'Tarjeta',       0, 5);

-- TODO(negocio): direcciones y teléfonos reales de cada puesto.
INSERT INTO locations (slug, name, kind, address, receipt_series, display_order) VALUES
  ('pisco-comercial', 'Puesto Comercial (Pisco)', 'retail',   'Mercado de Pisco', 'NV01', 1),
  ('pisco-servicios', 'Puesto Servicios (Pisco)', 'services', 'Mercado de Pisco', 'NV02', 2),
  ('san-clemente',    'Puesto San Clemente',      'mixed',    'San Clemente',     'NV03', 3);

-- TODO(negocio): número real de WhatsApp (solo dígitos con código de país).
-- La plantilla es el encabezado; nombre y código se agregan solos debajo
-- (admite también los marcadores [cliente] y [codigo]).
INSERT INTO whatsapp_config (id, phone_number, message_template) VALUES
  (1, '51900000000', '¡Hola F&A Grupo Textil! Quiero cotizar lo siguiente:');

INSERT INTO expense_categories (name) VALUES
  ('Telas'), ('Insumos (hilos, vinil, tintas)'), ('Personal'), ('Alquiler de puestos'),
  ('Servicios (luz, agua, internet)'), ('Transporte'), ('Mantenimiento de máquinas'),
  ('Publicidad'), ('Otros');

-- Catálogo de telas del HTML legacy, de ligeras a pesadas.
INSERT INTO fabrics (name, weight_label, description, display_order) VALUES
  ('Jersey 30/1',              'Ligero',          'Polos y prendas frescas',                        1),
  ('Jersey 24/1',              'Ligero a medio',  'Polos',                                          2),
  ('Jersey 20/1',              'Medio',           'Prendas casuales',                               3),
  ('Rib',                      'Elástico',        'Cuellos y puños',                                4),
  ('Interlock',                'Doble tejido',    'Prendas suaves',                                 5),
  ('Piqué',                    'Textura',         'Polos tipo camisa',                              6),
  ('Franela',                  'Suave',           'Prendas abrigadoras',                            7),
  ('French Terry',             'Medio a grueso',  'Buzos',                                          8),
  ('Felpa',                    'Gruesa',          'Polerones',                                      9),
  ('Drill',                    'Resistente',      'Uniformes',                                      10),
  ('Denim',                    'Pesado',          'Prendas casuales',                               11),
  ('Taslan y telas técnicas',  'Variable',        'Deportivas y exteriores; varían según acabado',  12);
