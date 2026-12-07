-- =============================================================================
-- SC Indumentaria - Esquema Principal PostgreSQL (3FN)
-- Compatible con Supabase (PostgreSQL 15+) y pgAdmin
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Función reutilizable para actualizar automáticamente la columna updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Usuarios (Administradores del panel privado)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL CHECK (LENGTH(TRIM(nombre)) > 0),
  email VARCHAR(150) NOT NULL UNIQUE CHECK (LENGTH(TRIM(email)) > 0),
  password_hash TEXT NOT NULL,
  rol VARCHAR(30) NOT NULL DEFAULT 'ADMIN' CHECK (rol IN ('ADMIN', 'SUPERADMIN')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_usuarios_updated_at ON usuarios;
CREATE TRIGGER trg_usuarios_updated_at
BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Refresh Tokens (Sesiones JWT rotativas y revocables)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_refresh_tokens_updated_at ON refresh_tokens;
CREATE TRIGGER trg_refresh_tokens_updated_at
BEFORE UPDATE ON refresh_tokens
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Categorías de productos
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
  nombre VARCHAR(150) NOT NULL CHECK (LENGTH(TRIM(nombre)) > 0),
  slug VARCHAR(170) NOT NULL UNIQUE CHECK (LENGTH(TRIM(slug)) > 0),
  descripcion TEXT,
  precio_costo NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_costo >= 0),
  precio_minorista NUMERIC(12, 2) NOT NULL CHECK (precio_minorista >= 0),
  precio_mayorista NUMERIC(12, 2) NOT NULL CHECK (precio_mayorista >= 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_productos_updated_at ON productos;
CREATE TRIGGER trg_productos_updated_at
BEFORE UPDATE ON productos
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Variantes de producto (Control de stock por talle y color)
--    talle VARCHAR flexible para admitir letras (S, XL), números (40, 42) o Único
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS producto_variantes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  talle VARCHAR(30) NOT NULL CHECK (LENGTH(TRIM(talle)) > 0),
  color VARCHAR(60) NOT NULL CHECK (LENGTH(TRIM(color)) > 0),
  sku VARCHAR(80) UNIQUE,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  precio_override NUMERIC(12, 2) CHECK (precio_override IS NULL OR precio_override >= 0),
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

-- -----------------------------------------------------------------------------
-- 6. Imágenes de producto (URLs WebP en Cloudinary asociadas al producto general)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS producto_imagenes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  url TEXT NOT NULL CHECK (LENGTH(TRIM(url)) > 0),
  public_id VARCHAR(255),
  es_principal BOOLEAN NOT NULL DEFAULT FALSE,
  orden INTEGER NOT NULL DEFAULT 0 CHECK (orden >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_producto_imagenes_updated_at ON producto_imagenes;
CREATE TRIGGER trg_producto_imagenes_updated_at
BEFORE UPDATE ON producto_imagenes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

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
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS venta_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id BIGINT NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  tipo_precio VARCHAR(20) NOT NULL CHECK (tipo_precio IN ('MINORISTA', 'MAYORISTA', 'CUSTOM')),
  costo_unitario NUMERIC(12, 2) NOT NULL CHECK (costo_unitario >= 0),
  precio_unitario NUMERIC(12, 2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 10. Movimientos de inventario (Auditoría histórica de entradas, salidas y ajustes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  venta_id BIGINT REFERENCES ventas(id) ON DELETE SET NULL,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  tipo VARCHAR(25) NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO')),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  stock_anterior INTEGER NOT NULL CHECK (stock_anterior >= 0),
  stock_nuevo INTEGER NOT NULL CHECK (stock_nuevo >= 0),
  motivo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  CONSTRAINT chk_tandas_fechas CHECK (fecha_cierre IS NULL OR fecha_cierre >= fecha_apertura)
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
  tanda_id BIGINT NOT NULL REFERENCES tandas(id) ON DELETE CASCADE,
  variante_id BIGINT NOT NULL REFERENCES producto_variantes(id) ON DELETE RESTRICT,
  venta_id BIGINT REFERENCES ventas(id) ON DELETE SET NULL,
  cliente_nombre VARCHAR(120) NOT NULL CHECK (LENGTH(TRIM(cliente_nombre)) > 0),
  cliente_telefono VARCHAR(40),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  senia NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (senia >= 0),
  precio_pactado NUMERIC(12, 2) NOT NULL CHECK (precio_pactado >= 0),
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'ENTREGADO', 'CANCELADO')),
  observaciones TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_tanda_pedidos_updated_at ON tanda_pedidos;
CREATE TRIGGER trg_tanda_pedidos_updated_at
BEFORE UPDATE ON tanda_pedidos
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- ÍNDICES DE RENDIMIENTO (Claves foráneas y búsquedas frecuentes)
-- =============================================================================

-- Refresh tokens
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_usuario_id ON refresh_tokens (usuario_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens (expires_at) WHERE revoked = FALSE;

-- Catálogo público y productos
CREATE INDEX IF NOT EXISTS idx_productos_categoria_id ON productos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_productos_activos ON productos (categoria_id, created_at DESC) WHERE activo = TRUE;

-- Variantes e imágenes
CREATE INDEX IF NOT EXISTS idx_producto_variantes_producto_id ON producto_variantes (producto_id);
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
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_tanda_id ON tanda_pedidos (tanda_id);
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_variante_id ON tanda_pedidos (variante_id);
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_venta_id ON tanda_pedidos (venta_id) WHERE venta_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tanda_pedidos_estado ON tanda_pedidos (tanda_id, estado);

-- =============================================================================
-- SEGURIDAD EN SUPABASE (Row Level Security)
-- Express se conecta mediante Session Pooler con rol privilegiado (bypassea RLS),
-- mientras que habilitar RLS sin políticas bloquea cualquier acceso público accidental
-- desde la API PostgREST de Supabase (rol anon / authenticated).
-- =============================================================================

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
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

COMMIT;
