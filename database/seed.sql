-- =============================================================================
-- SC Indumentaria - Datos Iniciales (Idempotente)
-- Se puede ejecutar múltiples veces sin duplicar registros ni arrojar error.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Categorías iniciales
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
--    (Preparado para sumar Transferencia, Débito y Crédito más adelante)
-- -----------------------------------------------------------------------------
INSERT INTO medios_pago (nombre, activo)
VALUES
  ('Efectivo', TRUE),
  ('Mercado Pago', TRUE)
ON CONFLICT DO NOTHING;

COMMIT;
