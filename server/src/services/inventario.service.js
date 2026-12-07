import { pool } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';

function mapMovementUiLabel(row) {
  if (row.venta_id !== null && row.venta_id !== undefined) {
    return row.tipo === 'SALIDA' ? 'Venta' : 'Anulación venta';
  }
  return 'Ajuste manual';
}

export function formatMovementRow(row) {
  const stockAnterior = Number(row.stock_anterior);
  const stockNuevo = Number(row.stock_nuevo);

  return {
    id: Number(row.id),
    fecha: row.created_at,
    producto_id: Number(row.producto_id),
    producto_nombre: row.producto_nombre,
    variante_id: Number(row.variante_id),
    color: row.color,
    talle: row.talle,
    tipo_db: row.tipo,
    tipo: mapMovementUiLabel(row),
    cantidad: Number(row.cantidad),
    diferencia: stockNuevo - stockAnterior,
    stock_anterior: stockAnterior,
    stock_nuevo: stockNuevo,
    motivo: row.motivo || null,
    venta_id: row.venta_id ? Number(row.venta_id) : null,
    usuario_id: Number(row.usuario_id),
    usuario_nombre: row.usuario_nombre || null,
  };
}

/**
 * Lista el historial auditable de movimientos de stock (más recientes primero).
 */
export async function listInventoryMovements({ limit = 250 } = {}) {
  const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 250));

  const { rows } = await pool.query(
    `SELECT m.id,
            m.variante_id,
            m.venta_id,
            m.usuario_id,
            m.tipo,
            m.cantidad,
            m.stock_anterior,
            m.stock_nuevo,
            m.motivo,
            m.created_at,
            pv.color,
            pv.talle,
            p.id AS producto_id,
            p.nombre AS producto_nombre,
            u.nombre AS usuario_nombre
     FROM movimientos_inventario m
     JOIN producto_variantes pv ON pv.id = m.variante_id
     JOIN productos p ON p.id = pv.producto_id
     JOIN usuarios u ON u.id = m.usuario_id
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT $1`,
    [safeLimit]
  );

  return rows.map(formatMovementRow);
}

/**
 * Aplica uno o múltiples ajustes de stock en una transacción atómica libre de deadlocks
 * (bloqueando filas FOR UPDATE en orden ascendente de variante_id).
 */
export async function applyBatchStockAdjustments({ changes, motivo, esEntrada = false }, userId) {
  if (!Array.isArray(changes) || changes.length === 0) {
    throw new AppError('Debés enviar al menos un cambio de stock.', 400);
  }

  // Consolidar cambios repetidos por varianteId y validar enteros >= 0
  const consolidated = new Map();
  for (const item of changes) {
    const varId = Number(item.varianteId ?? item.variante_id);
    const nextStock = Number(item.newStock ?? item.stock_nuevo);

    if (!Number.isInteger(varId) || varId <= 0) {
      throw new AppError('Identificador de variante inválido en los ajustes.', 400);
    }
    if (!Number.isFinite(nextStock) || nextStock < 0) {
      throw new AppError('El nuevo stock no puede ser negativo.', 400);
    }

    consolidated.set(varId, Math.trunc(nextStock));
  }

  // Orden ascendente para evitar deadlocks entre transacciones concurrentes
  const sortedVarIds = Array.from(consolidated.keys()).sort((a, b) => a - b);
  const cleanMotivo = String(motivo || '').trim() || 'Ajuste manual desde panel de stock';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const createdMovements = [];

    for (const varId of sortedVarIds) {
      const targetStock = consolidated.get(varId);

      const lockRes = await client.query(
        `SELECT pv.id, pv.stock, pv.color, pv.talle,
                p.id AS producto_id, p.nombre AS producto_nombre
         FROM producto_variantes pv
         JOIN productos p ON p.id = pv.producto_id
         WHERE pv.id = $1
         FOR UPDATE OF pv`,
        [varId]
      );

      if (lockRes.rows.length === 0) {
        throw new AppError(`La variante con ID ${varId} no existe.`, 404);
      }

      const row = lockRes.rows[0];
      const currentStock = Number(row.stock);

      if (targetStock === currentStock) {
        continue;
      }

      const isIncrease = targetStock > currentStock;
      const cantidad = isIncrease
        ? targetStock - currentStock
        : currentStock - targetStock;
      const tipo = isIncrease
        ? esEntrada
          ? 'ENTRADA'
          : 'AJUSTE_POSITIVO'
        : 'AJUSTE_NEGATIVO';

      await client.query(
        'UPDATE producto_variantes SET stock = $1 WHERE id = $2',
        [targetStock, varId]
      );

      const movRes = await client.query(
        `INSERT INTO movimientos_inventario (
           variante_id, usuario_id, tipo, cantidad,
           stock_anterior, stock_nuevo, motivo
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, variante_id, venta_id, usuario_id, tipo, cantidad,
                   stock_anterior, stock_nuevo, motivo, created_at`,
        [varId, userId, tipo, cantidad, currentStock, targetStock, cleanMotivo]
      );

      createdMovements.push(
        formatMovementRow({
          ...movRes.rows[0],
          producto_id: row.producto_id,
          producto_nombre: row.producto_nombre,
          color: row.color,
          talle: row.talle,
        })
      );
    }

    await client.query('COMMIT');

    return {
      applied: createdMovements.length,
      movimientos: createdMovements,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
