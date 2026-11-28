-- Ajustes de negocio (fila única, id = 1). Editable solo por el owner desde el CMS.
-- max_seller_discount_bp: tope de regateo de un vendedor sobre el precio de lista,
-- en puntos básicos (2000 = 20 %). Admin/owner no tienen tope.
CREATE TABLE business_settings (
  id                      INTEGER PRIMARY KEY CHECK (id = 1),
  max_seller_discount_bp  INTEGER NOT NULL DEFAULT 2000
                          CHECK (max_seller_discount_bp BETWEEN 0 AND 10000),
  updated_at              TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO business_settings (id, max_seller_discount_bp) VALUES (1, 2000);
