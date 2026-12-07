import { env } from '../config/env.js';

/**
 * Error operacional controlado para lanzar desde servicios o controladores.
 * Ejemplo: throw new AppError('Stock insuficiente para la variante seleccionada.', 409);
 */
export class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Traduce códigos de error nativos de PostgreSQL (23505, 23514, 23503, 22P02)
 * a respuestas HTTP claras para el cliente sin exponer detalles internos del motor.
 */
function mapPostgresError(err) {
  const constraint = err.constraint || '';

  // 23505: Violación de restricción UNIQUE
  if (err.code === '23505') {
    const uniqueMessages = {
      usuarios_email_key: 'Ya existe un usuario registrado con ese correo electrónico.',
      uq_usuarios_email_lower: 'Ya existe un usuario registrado con ese correo electrónico.',
      categorias_nombre_key: 'Ya existe una categoría con ese nombre.',
      categorias_slug_key: 'Ya existe una categoría con ese identificador (slug).',
      productos_codigo_key: 'Ya existe un producto con ese código interno.',
      uq_productos_codigo_lower: 'Ya existe un producto con ese código interno.',
      productos_slug_key: 'Ya existe un producto con ese nombre o slug.',
      producto_variantes_sku_key: 'Ya existe una variante registrada con ese código SKU.',
      uq_producto_variantes_sku_lower: 'Ya existe una variante registrada con ese código SKU.',
      uq_producto_variantes_prod_color_talle:
        'Ya existe esa combinación de color y talle para este producto.',
      uq_producto_imagenes_principal:
        'Este producto ya tiene una imagen marcada como principal.',
      uq_producto_imagenes_prod_url:
        'Esa imagen ya está asociada a este producto.',
      medios_pago_nombre_key: 'Ya existe un medio de pago con ese nombre.',
    };

    return {
      statusCode: 409,
      message:
        uniqueMessages[constraint] ||
        'Ya existe un registro con esos mismos datos únicos.',
    };
  }

  // 23514: Violación de restricción CHECK
  if (err.code === '23514') {
    const checkMessages = {
      chk_productos_mayorista_lte_minorista:
        'El precio mayorista no puede superar al precio minorista.',
      chk_venta_items_subtotal:
        'El subtotal del ítem no coincide con cantidad × precio unitario.',
      chk_movimientos_stock_coherente:
        'Inconsistencia matemática al calcular el nuevo stock del movimiento.',
      chk_tandas_fechas:
        'La fecha de cierre de la tanda no puede ser anterior a su apertura.',
      chk_tandas_cerrada_con_fecha:
        'Para cerrar una tanda se debe registrar su fecha de cierre.',
      chk_tanda_pedidos_senia_lte_total:
        'La seña no puede superar el monto total pactado del pedido.',
      chk_tanda_pedidos_venta_solo_entregado:
        'Solo un pedido en estado ENTREGADO puede vincularse a una venta.',
      chk_producto_imagenes_color_hex:
        'El código de color hexadecimal debe tener formato #RRGGBB (ej. #1E293B).',
    };

    return {
      statusCode: 400,
      message:
        checkMessages[constraint] ||
        'Los datos enviados no cumplen las reglas de validación (valores negativos o fuera de rango).',
    };
  }

  // 23503: Violación de clave foránea (FK inexistente o bloqueo ON DELETE RESTRICT)
  if (err.code === '23503') {
    return {
      statusCode: 409,
      message:
        'No se puede completar la operación porque el registro referenciado no existe o tiene historial asociado protegido.',
    };
  }

  // 22P02: Sintaxis de tipo inválida (ej. texto en un parámetro numérico BIGINT)
  if (err.code === '22P02') {
    return {
      statusCode: 400,
      message: 'Formato de identificador o tipo de dato inválido.',
    };
  }

  return null;
}

/**
 * Middleware 404 para rutas inexistentes.
 */
export function notFoundHandler(req, res, _next) {
  res.status(404).json({
    status: 'error',
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Middleware global de manejo de errores para Express 5.
 */
export function errorHandler(err, _req, res, _next) {
  // 1. Errores controlados de negocio (AppError)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // 2. JSON malformado en el body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      status: 'error',
      message: 'El cuerpo JSON enviado tiene un formato inválido.',
    });
  }

  // 3. Errores de JWT
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      status: 'error',
      message: 'La sesión expiró. Por favor, volvé a iniciar sesión.',
    });
  }
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      status: 'error',
      message: 'Token de autenticación inválido.',
    });
  }

  // 4. Errores de integridad / constraints de PostgreSQL
  const pgMapped = mapPostgresError(err);
  if (pgMapped) {
    return res.status(pgMapped.statusCode).json({
      status: 'error',
      message: pgMapped.message,
    });
  }

  // 5. Error inesperado (500)
  console.error('[Error no controlado]:', err);

  return res.status(500).json({
    status: 'error',
    message: 'Error interno del servidor.',
    ...(env.NODE_ENV === 'development' ? { debug: err.message } : {}),
  });
}
