-- =============================================================================
-- SC Indumentaria - Esquema Principal PostgreSQL (3FN)
-- Compatible con Supabase (PostgreSQL 15+) y pgAdmin
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Función reutilizable para actualizar automáticamente la columna updated_at
-- search_path fijo: evita el aviso "Function Search Path Mutable" del Security
-- Advisor de Supabase (NOW() vive en pg_catalog, siempre visible).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Usuarios (Administradores del panel privado vinculados a Supabase Auth)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  auth_user_id UUID UNIQUE,
  nombre VARCHAR(100) NOT NULL CHECK (LENGTH(TRIM(nombre)) > 0),
  email VARCHAR(150) NOT NULL UNIQUE CHECK (LENGTH(TRIM(email)) > 0),
  rol VARCHAR(30) NOT NULL DEFAULT 'ADMIN' CHECK (rol IN ('ADMIN', 'SUPERADMIN')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_usuarios_updated_at ON usuarios;
CREATE TRIGGER trg_usuarios_updated_at
BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Email único sin distinguir mayúsculas (ADMIN@x.com = admin@x.com).
-- El backend debe guardar y buscar el email normalizado con LOWER(TRIM(...)).
CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_email_lower
  ON usuarios (LOWER(email));

-- -----------------------------------------------------------------------------
-- 2. Categorías de productos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categorias (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE CHECK (LENGTH(TRIM(nombre)) > 0),
  slug VARCHAR(100) NOT NULL UNIQUE CHECK (LENGTH(TRIM(slug)) > 0),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_categorias_updated_at ON categorias;
CREATE TRIGGER trg_categorias_updated_at
BEFORE UPDATE ON categorias
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Productos (Catálogo base y precios vigentes en ARS)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  categoria_id BIGINT NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT,
  codigo VARCHAR(40) UNIQUE,
  nombre VARCHAR(150) NOT NULL CHECK (LENGTH(TRIM(nombre)) > 0),
  slug VARCHAR(170) NOT NULL UNIQUE CHECK (LENGTH(TRIM(slug)) > 0),
  descripcion TEXT,
  destacados TEXT[] NOT NULL DEFAULT '{}',
  nota_precio VARCHAR(150),
  min_mayorista INTEGER NOT NULL DEFAULT 0,
  tabla_medidas_url TEXT,
  precio_costo NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_costo >= 0),
  precio_minorista NUMERIC(12, 2) NOT NULL CHECK (precio_minorista >= 0),
  -- Opcional (NULL permitido) para productos que solo tienen un único precio (ej. guantes)
  precio_mayorista NUMERIC(12, 2) CHECK (precio_mayorista IS NULL OR precio_mayorista >= 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_productos_codigo_no_vacio CHECK (codigo IS NULL OR LENGTH(TRIM(codigo)) > 0),
  CONSTRAINT chk_productos_min_mayorista CHECK (min_mayorista >= 0),
  CONSTRAINT chk_productos_tabla_medidas_url CHECK (
    tabla_medidas_url IS NULL OR LENGTH(TRIM(tabla_medidas_url)) > 0
  ),
  -- Si tiene precio mayorista, nunca puede superar al minorista
  CONSTRAINT chk_productos_mayorista_lte_minorista CHECK (
    precio_mayorista IS NULL OR precio_mayorista <= precio_minorista
  )
);

DROP TRIGGER IF EXISTS trg_productos_updated_at ON productos;
CREATE TRIGGER trg_productos_updated_at
BEFORE UPDATE ON productos
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Código interno único sin distinguir mayúsculas (SC-PAN-01 = sc-pan-01)
CREATE UNIQUE INDEX IF NOT EXISTS uq_productos_codigo_lower
  ON productos (LOWER(TRIM(codigo))) WHERE codigo IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 5. Variantes de producto (Control de stock por talle y color)
--    talle VARCHAR flexible para admitir letras (S, XL), números (40, 42) o Único
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS producto_variantes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  talle VARCHAR(30) NOT NULL CHECK (LENGTH(TRIM(talle)) > 0),
  color VARCHAR(60) NOT NULL CHECK (LENGTH(TRIM(color)) > 0),
  -- SKU opcional: NULL permitido (varios NULL no chocan). Cadena vacía prohibida:
  -- el backend debe convertir '' a NULL.
  sku VARCHAR(80) UNIQUE CHECK (sku IS NULL OR LENGTH(TRIM(sku)) > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_producto_variantes_updated_at ON producto_variantes;
CREATE TRIGGER trg_producto_variantes_updated_at
BEFORE UPDATE ON producto_variantes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Evita duplicar la misma combinación color + talle en un mismo producto (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS uq_producto_variantes_prod_color_talle
  ON producto_variantes (producto_id, LOWER(TRIM(color)), LOWER(TRIM(talle)));

-- SKU único sin distinguir mayúsculas (REM-01 = rem-01); los NULL quedan fuera
CREATE UNIQUE INDEX IF NOT EXISTS uq_producto_variantes_sku_lower
  ON producto_variantes (LOWER(TRIM(sku))) WHERE sku IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 6. Imágenes de producto (Rutas estáticas /productos/... o URLs externas/Cloudinary)
--    Permite asociar opcionalmente cada imagen a un color y su código hex (#RRGGBB)
--    para mantener 3FN sin repetir la URL en cada talle de producto_variantes.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS producto_imagenes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  url TEXT NOT NULL CHECK (LENGTH(TRIM(url)) > 0),
  public_id VARCHAR(255),
  color VARCHAR(60),
  color_hex VARCHAR(7),
  es_principal BOOLEAN NOT NULL DEFAULT FALSE,
  orden INTEGER NOT NULL DEFAULT 0 CHECK (orden >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_producto_imagenes_color CHECK (color IS NULL OR LENGTH(TRIM(color)) > 0),
  CONSTRAINT chk_producto_imagenes_color_hex CHECK (
    color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$'
  )
);

DROP TRIGGER IF EXISTS trg_producto_imagenes_updated_at ON producto_imagenes;
CREATE TRIGGER trg_producto_imagenes_updated_at
BEFORE UPDATE ON producto_imagenes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Como máximo una imagen principal por producto
CREATE UNIQUE INDEX IF NOT EXISTS uq_producto_imagenes_principal
  ON producto_imagenes (producto_id) WHERE es_principal = TRUE;

-- Evita duplicar la misma combinación de color + URL dentro de un mismo producto,
-- permitiendo que dos colores distintos compartan temporalmente una misma URL si hace falta.
DROP INDEX IF EXISTS uq_producto_imagenes_prod_url;
CREATE UNIQUE INDEX IF NOT EXISTS uq_producto_imagenes_prod_color_url
  ON producto_imagenes (producto_id, COALESCE(LOWER(TRIM(color)), ''), url);

-- -----------------------------------------------------------------------------
-- 7. Medios de pago (Normalizado para escalabilidad de caja)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medios_pago (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE CHECK (LENGTH(TRIM(nombre)) > 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_medios_pago_updated_at ON medios_pago;
CREATE TRIGGER trg_medios_pago_updated_at
BEFORE UPDATE ON medios_pago
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. Ventas (Cabecera / Ticket)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ventas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  medio_pago_id BIGINT NOT NULL REFERENCES medios_pago(id) ON DELETE RESTRICT,
  cliente_nombre VARCHAR(120),
  total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
  estado VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA' CHECK (estado IN ('COMPLETADA', 'ANULADA')),
  observaciones TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_ventas_updated_at ON ventas;
CREATE TRIGGER trg_ventas_updated_at
BEFORE UPDATE ON ventas
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. Ítems de venta (Snapshot inmutable de costo y precio al momento de vender)
--    Las ventas no se borran: se anulan (estado = 'ANULADA'). Por eso RESTRICT.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS venta_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id BIGINT NOT NULL REFERENCES ventas(id) ON DELETE RESTRICT,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  tipo_precio VARCHAR(20) NOT NULL CHECK (tipo_precio IN ('MINORISTA', 'MAYORISTA', 'CUSTOM')),
  costo_unitario NUMERIC(12, 2) NOT NULL CHECK (costo_unitario >= 0),
  precio_unitario NUMERIC(12, 2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Sin descuentos por línea: el subtotal debe ser exactamente cantidad x precio
  CONSTRAINT chk_venta_items_subtotal CHECK (subtotal = cantidad * precio_unitario)
);

-- -----------------------------------------------------------------------------
-- 10. Movimientos de inventario (Auditoría histórica de entradas, salidas y ajustes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  venta_id BIGINT REFERENCES ventas(id) ON DELETE RESTRICT,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  tipo VARCHAR(25) NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO')),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  stock_anterior INTEGER NOT NULL CHECK (stock_anterior >= 0),
  stock_nuevo INTEGER NOT NULL CHECK (stock_nuevo >= 0),
  motivo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- El stock resultante debe ser coherente con el tipo y la cantidad del movimiento
  CONSTRAINT chk_movimientos_stock_coherente CHECK (
    (tipo IN ('ENTRADA', 'AJUSTE_POSITIVO') AND stock_nuevo = stock_anterior + cantidad)
    OR
    (tipo IN ('SALIDA', 'AJUSTE_NEGATIVO') AND stock_nuevo = stock_anterior - cantidad)
  )
);

-- -----------------------------------------------------------------------------
-- 11. Tandas de compra a proveedores
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tandas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL CHECK (LENGTH(TRIM(nombre)) > 0),
  proveedor VARCHAR(120),
  estado VARCHAR(20) NOT NULL DEFAULT 'ABIERTA' CHECK (estado IN ('ABIERTA', 'PEDIDA', 'RECIBIDA', 'CERRADA')),
  fecha_apertura TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_cierre TIMESTAMPTZ,
  observaciones TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tandas_fechas CHECK (fecha_cierre IS NULL OR fecha_cierre >= fecha_apertura),
  -- Una tanda CERRADA debe tener fecha de cierre
  CONSTRAINT chk_tandas_cerrada_con_fecha CHECK (estado <> 'CERRADA' OR fecha_cierre IS NOT NULL)
);

DROP TRIGGER IF EXISTS trg_tandas_updated_at ON tandas;
CREATE TRIGGER trg_tandas_updated_at
BEFORE UPDATE ON tandas
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 12. Pedidos por encargo dentro de una tanda (con seña y vínculo opcional a venta)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tanda_pedidos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tanda_id BIGINT NOT NULL REFERENCES tandas(id) ON DELETE RESTRICT,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  venta_id BIGINT REFERENCES ventas(id) ON DELETE RESTRICT,
  cliente_nombre VARCHAR(120) NOT NULL CHECK (LENGTH(TRIM(cliente_nombre)) > 0),
  cliente_telefono VARCHAR(40),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  -- Registro operativo de lo señado (saldo a cobrar = cantidad * precio_pactado - senia).
  -- La caja real lee únicamente ventas COMPLETADAS: al entregar y generar la venta,
  -- ventas.total registra el total completo del pedido para no duplicar ingresos.
  senia NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (senia >= 0),
  precio_pactado NUMERIC(12, 2) NOT NULL CHECK (precio_pactado >= 0),
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'ENTREGADO', 'CANCELADO')),
  observaciones TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- La seña no puede superar el total pactado del pedido
  CONSTRAINT chk_tanda_pedidos_senia_lte_total CHECK (senia <= cantidad * precio_pactado),
  -- Solo un pedido ENTREGADO puede estar vinculado a una venta (el vínculo sigue siendo opcional)
  CONSTRAINT chk_tanda_pedidos_venta_solo_entregado CHECK (venta_id IS NULL OR estado = 'ENTREGADO')
);

DROP TRIGGER IF EXISTS trg_tanda_pedidos_updated_at ON tanda_pedidos;
CREATE TRIGGER trg_tanda_pedidos_updated_at
BEFORE UPDATE ON tanda_pedidos
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- ÍNDICES DE RENDIMIENTO (Claves foráneas y búsquedas frecuentes)
-- =============================================================================

-- Catálogo público y productos
CREATE INDEX IF NOT EXISTS idx_productos_categoria_id ON productos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_productos_activos ON productos (categoria_id, created_at DESC) WHERE activo = TRUE;

-- Variantes e imágenes
-- (producto_id ya está cubierto por uq_producto_variantes_prod_color_talle)
DROP INDEX IF EXISTS idx_producto_variantes_producto_id;
CREATE INDEX IF NOT EXISTS idx_producto_variantes_activas ON producto_variantes (producto_id) WHERE activa = TRUE;
CREATE INDEX IF NOT EXISTS idx_producto_imagenes_producto_orden ON producto_imagenes (producto_id, orden);

-- Ventas e ítems (reportes financieros y caja por medio de pago / fecha)
CREATE INDEX IF NOT EXISTS idx_ventas_usuario_id ON ventas (usuario_id);
CREATE INDEX IF NOT EXISTS idx_ventas_medio_pago_id ON ventas (medio_pago_id);
CREATE INDEX IF NOT EXISTS idx_ventas_created_at ON ventas (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ventas_completadas_fecha ON ventas (medio_pago_id, created_at DESC) WHERE estado = 'COMPLETADA';
CREATE INDEX IF NOT EXISTS idx_venta_items_venta_id ON venta_items (venta_id);
CREATE INDEX IF NOT EXISTS idx_venta_items_variante_id ON venta_items (variante_id);

-- Movimientos de inventario
CREATE INDEX IF NOT EXISTS idx_movimientos_variante_id ON movimientos_inventario (variante_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movimientos_venta_id ON movimientos_inventario (venta_id) WHERE venta_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_movimientos_usuario_id ON movimientos_inventario (usuario_id);

-- Tandas y pedidos
CREATE INDEX IF NOT EXISTS idx_tandas_estado ON tandas (estado, fecha_apertura DESC);
-- (tanda_id ya está cubierto por idx_tanda_pedidos_estado)
DROP INDEX IF EXISTS idx_tanda_pedidos_tanda_id;
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_variante_id ON tanda_pedidos (variante_id);
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_venta_id ON tanda_pedidos (venta_id) WHERE venta_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_estado ON tanda_pedidos (tanda_id, estado);

-- =============================================================================
-- VISTA PÚBLICA DEL CATÁLOGO (Excluye precio_costo para clientes anónimos)
-- =============================================================================

CREATE OR REPLACE VIEW public.catalogo_publico AS
SELECT
  p.id,
  p.categoria_id,
  p.codigo,
  p.nombre,
  p.slug,
  p.descripcion,
  p.destacados,
  p.nota_precio,
  p.min_mayorista,
  p.tabla_medidas_url,
  p.precio_minorista,
  p.precio_mayorista,
  p.created_at
FROM public.productos p
JOIN public.categorias c ON c.id = p.categoria_id
WHERE p.activo = TRUE
  AND c.activa = TRUE;

GRANT SELECT ON public.catalogo_publico TO anon, authenticated;

-- =============================================================================
-- SEGURIDAD EN SUPABASE (Row Level Security)
-- Arquitectura híbrida:
--   - Catálogo público: lectura directa desde Supabase vía vista catalogo_publico
--     (sin precio_costo) + políticas SELECT en categorias, producto_variantes y
--     producto_imagenes para anon / authenticated.
--   - Panel Admin: Express se conecta por Session Pooler con el rol postgres
--     (dueño de las tablas, no sujeto a RLS). El resto de las tablas permanece
--     sin políticas públicas para bloquear todo acceso directo desde PostgREST.
-- =============================================================================

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE producto_variantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE producto_imagenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE medios_pago ENABLE ROW LEVEL SECURITY;
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimientos_inventario ENABLE ROW LEVEL SECURITY;
ALTER TABLE tandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE tanda_pedidos ENABLE ROW LEVEL SECURITY;

-- Políticas de lectura pública solo para el catálogo
DROP POLICY IF EXISTS "Lectura publica categorias activas" ON categorias;
CREATE POLICY "Lectura publica categorias activas"
  ON categorias
  FOR SELECT
  TO anon, authenticated
  USING (activa = TRUE);

DROP POLICY IF EXISTS "Lectura publica variantes activas" ON producto_variantes;
CREATE POLICY "Lectura publica variantes activas"
  ON producto_variantes
  FOR SELECT
  TO anon, authenticated
  USING (activa = TRUE);

DROP POLICY IF EXISTS "Lectura publica imagenes de productos" ON producto_imagenes;
CREATE POLICY "Lectura publica imagenes de productos"
  ON producto_imagenes
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

COMMIT;
