-- =============================================================================
-- SC Indumentaria - Datos Iniciales y Catálogo Real (Idempotente)
-- Se puede ejecutar múltiples veces sin duplicar registros ni arrojar error.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Categorías iniciales (8 categorías escalables)
-- -----------------------------------------------------------------------------
INSERT INTO categorias (nombre, slug, activa)
VALUES
  ('Remeras', 'remeras', TRUE),
  ('Chombas', 'chombas', TRUE),
  ('Buzos', 'buzos', TRUE),
  ('Pantalones Cargo', 'pantalones-cargo', TRUE),
  ('Bermudas', 'bermudas', TRUE),
  ('Calzado de Seguridad', 'calzado-de-seguridad', TRUE),
  ('Gorras', 'gorras', TRUE),
  ('Accesorios', 'accesorios', TRUE)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Medios de pago iniciales
-- -----------------------------------------------------------------------------
INSERT INTO medios_pago (nombre, activo)
VALUES
  ('Efectivo', TRUE),
  ('Mercado Pago', TRUE),
  ('Transferencia', TRUE),
  ('Tarjeta de Débito', TRUE),
  ('Tarjeta de Crédito', TRUE)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Productos reales del catálogo SC Indumentaria (7 productos base)
-- -----------------------------------------------------------------------------
INSERT INTO productos (
  categoria_id,
  codigo,
  nombre,
  slug,
  descripcion,
  destacados,
  nota_precio,
  min_mayorista,
  tabla_medidas_url,
  precio_costo,
  precio_minorista,
  precio_mayorista,
  activo
)
SELECT
  c.id,
  p.codigo,
  p.nombre,
  p.slug,
  p.descripcion,
  p.destacados,
  p.nota_precio,
  p.min_mayorista,
  p.tabla_medidas_url,
  p.precio_costo,
  p.precio_minorista,
  p.precio_mayorista,
  TRUE
FROM (
  VALUES
    (
      'pantalones-cargo',
      'SC-PAN-01',
      'Pantalón Cargo',
      'pantalon-cargo',
      'Pantalón cargo de uso intensivo confeccionado en gabardina de 8 oz (100% algodón) con acabado sanforizado que mantiene la forma y el color lavado tras lavado.',
      ARRAY[
        '100% Algodón · Gabardina 8 oz',
        '6 bolsillos con fuelle y abrojo',
        'Costuras reforzadas (+20 atraques)',
        'Refuerzo en entrepierna',
        '5 pasacintos atracados'
      ],
      NULL::VARCHAR(150),
      5,
      '/productos/tabla-pantalon-cargo.jpeg',
      27450.00,
      45000.00,
      40000.00
    ),
    (
      'bermudas',
      'SC-BER-01',
      'Bermuda Cargo',
      'bermuda-cargo',
      'Bermuda cargo en gabardina 8 oz (100% algodón) que combina frescura y máxima resistencia. Acabado sanforizado antiencogimiento y color duradero para jornadas exigentes o uso outdoor.',
      ARRAY[
        '100% Algodón · Gabardina 8 oz',
        '6 bolsillos con fuelle y abrojo',
        'Costuras reforzadas (+20 atraques)',
        'Refuerzo en entrepierna',
        '5 pasacintos atracados'
      ],
      NULL,
      5,
      '/productos/tabla-bermuda-cargo.jpeg',
      22850.00,
      35000.00,
      30000.00
    ),
    (
      'remeras',
      'SC-REM-01',
      'Remera Algodón Peinado 24/1',
      'remera-algodon-peinado-24-1',
      'Remera de jersey 24/1 100% algodón peinado, suave y fresca al contacto con la piel. Tejido liviano y respirable que mantiene su forma tras múltiples lavados, ideal para uso diario o uniforme.',
      ARRAY[
        '100% Algodón Peinado',
        'Jersey 24/1 liviano y respirable',
        'Cuello a la base · Mangas cortas',
        'Alta resistencia a los lavados'
      ],
      NULL,
      10,
      '/productos/tabla-remera.jpeg',
      8800.00,
      15000.00,
      13000.00
    ),
    (
      'chombas',
      'SC-CHO-01',
      'Chomba de Piqué',
      'chomba-de-pique',
      'Chomba clásica en piqué 100% algodón que combina suavidad, frescura y resistencia. Cuenta con cuello de ribb a tono, puños tejidos y cartera con botones para un estilo prolijo y profesional.',
      ARRAY[
        '100% Algodón · Tela Piqué',
        'Cuello de ribb a tono',
        'Puños tejidos',
        'Cartera con botones'
      ],
      NULL,
      10,
      '/productos/tabla-chomba.webp',
      15400.00,
      21900.00,
      19000.00
    ),
    (
      'buzos',
      'SC-BUZ-01',
      'Buzo de Frisa Invisible',
      'buzo-de-frisa-invisible',
      'Buzo abrigado confeccionado en frisa algodón y poliéster (70/30) que brinda suavidad y alta durabilidad. Mantiene su forma frente al uso intensivo y los lavados frecuentes.',
      ARRAY[
        '70% Algodón / 30% Poliéster',
        'Frisa invisible abrigada',
        'Cuello a la base',
        'Cuello y puños en morley al tono'
      ],
      NULL,
      5,
      '/productos/tabla-buzo.jpeg',
      17200.00,
      27000.00,
      25000.00
    ),
    (
      'gorras',
      'SC-GOR-01',
      'Gorra de Gabardina',
      'gorra-de-gabardina',
      'Gorra clásica confeccionada en gabardina resistente con visera curva y ajuste regulable. Ideal para trabajo al aire libre, equipos y uso diario.',
      ARRAY[
        'Gabardina resistente',
        'Talle único regulable',
        'Visera curva',
        '8 colores disponibles'
      ],
      NULL,
      5,
      NULL,
      2720.00,
      5000.00,
      4000.00
    ),
    (
      'accesorios',
      'SC-GUA-01',
      'Guante Nitrilo Negro Descartable (Caja x 100 u.)',
      'guante-nitrilo-negro-caja-100',
      'Guantes descartables de nitrilo negro de alta resistencia y excelente agarre. Presentación en caja dispensadora por 100 unidades, ideales para talleres, mecánica, gastronomía e higiene.',
      ARRAY[
        'Caja x 100 unidades',
        'Nitrilo negro resistente',
        'Descartable · Buen agarre',
        'Talle único'
      ],
      'Precio por caja de 100 unidades',
      0,
      NULL,
      5500.00,
      9000.00,
      NULL
    )
) AS p(
  cat_slug,
  codigo,
  nombre,
  slug,
  descripcion,
  destacados,
  nota_precio,
  min_mayorista,
  tabla_medidas_url,
  precio_costo,
  precio_minorista,
  precio_mayorista
)
JOIN categorias c ON c.slug = p.cat_slug
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Imágenes por color de cada producto (33 fotos estáticas en /productos/...)
-- -----------------------------------------------------------------------------
INSERT INTO producto_imagenes (
  producto_id,
  url,
  color,
  color_hex,
  es_principal,
  orden
)
SELECT
  pr.id,
  img.url,
  img.color,
  img.color_hex,
  img.es_principal,
  img.orden
FROM (
  VALUES
    -- Pantalón Cargo
    ('pantalon-cargo', '/productos/pantalon-cargo-azul.jpg', 'Azul', '#1E293B', TRUE, 0),
    ('pantalon-cargo', '/productos/pantalon-cargo-beige.jpg', 'Beige', '#C2B299', FALSE, 1),
    ('pantalon-cargo', '/productos/pantalon-cargo-negro.jpg', 'Negro', '#111827', FALSE, 2),
    ('pantalon-cargo', '/productos/pantalon-cargo-verde.jpg', 'Verde', '#4B553A', FALSE, 3),
    ('pantalon-cargo', '/productos/pantalon-cargo-gris.jpg', 'Gris', '#6B7280', FALSE, 4),

    -- Bermuda Cargo
    ('bermuda-cargo', '/productos/bermuda-cargo-azul.jpg', 'Azul', '#1E293B', TRUE, 0),
    ('bermuda-cargo', '/productos/bermuda-cargo-beige.jpg', 'Beige', '#C2B299', FALSE, 1),
    ('bermuda-cargo', '/productos/bermuda-cargo-verde.jpg', 'Verde', '#4B553A', FALSE, 2),
    ('bermuda-cargo', '/productos/bermuda-cargo-negro.jpg', 'Negro', '#111827', FALSE, 3),

    -- Remera Algodón Peinado 24/1
    ('remera-algodon-peinado-24-1', '/productos/remera-algodon-negro.jpg', 'Negro', '#111827', TRUE, 0),
    ('remera-algodon-peinado-24-1', '/productos/remera-algodon-rojo.jpg', 'Rojo', '#B91C1C', FALSE, 1),
    ('remera-algodon-peinado-24-1', '/productos/remera-algodon-blanco.jpg', 'Blanco', '#F8FAFC', FALSE, 2),
    ('remera-algodon-peinado-24-1', '/productos/remera-algodon-azul-marino.jpg', 'Azul marino', '#1E293B', FALSE, 3),

    -- Chomba de Piqué
    ('chomba-de-pique', '/productos/chomba-pique-azul-marino.jpg', 'Azul marino', '#1E293B', TRUE, 0),
    ('chomba-de-pique', '/productos/chomba-pique-gris.jpg', 'Gris', '#9CA3AF', FALSE, 1),
    ('chomba-de-pique', '/productos/chomba-pique-blanco.jpg', 'Blanco', '#F8FAFC', FALSE, 2),
    ('chomba-de-pique', '/productos/chomba-pique-negro.jpg', 'Negro', '#111827', FALSE, 3),
    ('chomba-de-pique', '/productos/chomba-pique-rojo.jpg', 'Rojo', '#B91C1C', FALSE, 4),
    ('chomba-de-pique', '/productos/chomba-pique-verde.jpg', 'Verde', '#1F4D36', FALSE, 5),

    -- Buzo de Frisa Invisible
    ('buzo-de-frisa-invisible', '/productos/buzo-frisa-verde.jpg', 'Verde', '#1F4D36', TRUE, 0),
    ('buzo-de-frisa-invisible', '/productos/buzo-frisa-gris.jpg', 'Gris', '#9CA3AF', FALSE, 1),
    ('buzo-de-frisa-invisible', '/productos/buzo-frisa-blanco.jpg', 'Blanco', '#F8FAFC', FALSE, 2),
    ('buzo-de-frisa-invisible', '/productos/buzo-frisa-rojo.jpg', 'Rojo', '#B91C1C', FALSE, 3),
    ('buzo-de-frisa-invisible', '/productos/buzo-frisa-azul-marino.jpg', 'Azul marino', '#1E293B', FALSE, 4),

    -- Gorra de Gabardina
    ('gorra-de-gabardina', '/productos/gorra-gabardina-blanco.jpg', 'Blanco', '#F8FAFC', TRUE, 0),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-naranja.jpg', 'Naranja', '#EA580C', FALSE, 1),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-negro.jpg', 'Negro', '#111827', FALSE, 2),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-azul-francia.jpg', 'Azul Francia', '#1D4ED8', FALSE, 3),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-verde-lima.jpg', 'Verde lima', '#65A30D', FALSE, 4),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-verde-oscuro.jpg', 'Verde oscuro', '#14532D', FALSE, 5),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-beige.jpg', 'Beige', '#C2B299', FALSE, 6),
    ('gorra-de-gabardina', '/productos/gorra-gabardina-rojo.jpg', 'Rojo', '#B91C1C', FALSE, 7),

    -- Guante Nitrilo Negro
    ('guante-nitrilo-negro-caja-100', '/productos/guante-nitrilo-negro.jpg', 'Negro', '#111827', TRUE, 0)
) AS img(prod_slug, url, color, color_hex, es_principal, orden)
JOIN productos pr ON pr.slug = img.prod_slug
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. Variantes por color y talle (250 combinaciones reales, todas con stock = 0)
-- -----------------------------------------------------------------------------
INSERT INTO producto_variantes (
  producto_id,
  talle,
  color,
  sku,
  stock,
  activa
)
SELECT
  pr.id,
  t.talle,
  v.color,
  v.sku_prefix || '-' || v.color_code || '-' || UPPER(REPLACE(REPLACE(t.talle, ' ', ''), 'ú', 'u')),
  0,
  TRUE
FROM (
  VALUES
    -- Pantalón Cargo (talles 38 al 62)
    ('pantalon-cargo', 'SCPAN', 'Azul', 'AZU', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62']),
    ('pantalon-cargo', 'SCPAN', 'Beige', 'BEI', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62']),
    ('pantalon-cargo', 'SCPAN', 'Negro', 'NEG', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62']),
    ('pantalon-cargo', 'SCPAN', 'Verde', 'VER', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62']),
    ('pantalon-cargo', 'SCPAN', 'Gris', 'GRI', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62']),

    -- Bermuda Cargo (talles 38 al 64)
    ('bermuda-cargo', 'SCBER', 'Azul', 'AZU', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62','64']),
    ('bermuda-cargo', 'SCBER', 'Beige', 'BEI', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62','64']),
    ('bermuda-cargo', 'SCBER', 'Verde', 'VER', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62','64']),
    ('bermuda-cargo', 'SCBER', 'Negro', 'NEG', ARRAY['38','40','42','44','46','48','50','52','54','56','58','60','62','64']),

    -- Remera Algodón Peinado 24/1 (talles XS al 4XL)
    ('remera-algodon-peinado-24-1', 'SCREM', 'Negro', 'NEG', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('remera-algodon-peinado-24-1', 'SCREM', 'Rojo', 'ROJ', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('remera-algodon-peinado-24-1', 'SCREM', 'Blanco', 'BLA', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('remera-algodon-peinado-24-1', 'SCREM', 'Azul marino', 'AZM', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),

    -- Chomba de Piqué (talles XS al 4XL)
    ('chomba-de-pique', 'SCCHO', 'Azul marino', 'AZM', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('chomba-de-pique', 'SCCHO', 'Gris', 'GRI', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('chomba-de-pique', 'SCCHO', 'Blanco', 'BLA', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('chomba-de-pique', 'SCCHO', 'Negro', 'NEG', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('chomba-de-pique', 'SCCHO', 'Rojo', 'ROJ', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('chomba-de-pique', 'SCCHO', 'Verde', 'VER', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),

    -- Buzo de Frisa Invisible (talles XS al 4XL)
    ('buzo-de-frisa-invisible', 'SCBUZ', 'Verde', 'VER', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('buzo-de-frisa-invisible', 'SCBUZ', 'Gris', 'GRI', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('buzo-de-frisa-invisible', 'SCBUZ', 'Blanco', 'BLA', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('buzo-de-frisa-invisible', 'SCBUZ', 'Rojo', 'ROJ', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),
    ('buzo-de-frisa-invisible', 'SCBUZ', 'Azul marino', 'AZM', ARRAY['XS','S','M','L','XL','2XL','3XL','4XL']),

    -- Gorra de Gabardina (Talle único)
    ('gorra-de-gabardina', 'SCGOR', 'Blanco', 'BLA', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Naranja', 'NAR', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Negro', 'NEG', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Azul Francia', 'AZF', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Verde lima', 'VLI', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Verde oscuro', 'VOS', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Beige', 'BEI', ARRAY['Talle único']),
    ('gorra-de-gabardina', 'SCGOR', 'Rojo', 'ROJ', ARRAY['Talle único']),

    -- Guante Nitrilo Negro (Talle único)
    ('guante-nitrilo-negro-caja-100', 'SCGUA', 'Negro', 'NEG', ARRAY['Talle único'])
) AS v(prod_slug, sku_prefix, color, color_code, talles)
JOIN productos pr ON pr.slug = v.prod_slug
CROSS JOIN LATERAL unnest(v.talles) WITH ORDINALITY AS t(talle, ord)
ORDER BY pr.id, t.ord
ON CONFLICT DO NOTHING;

COMMIT;
