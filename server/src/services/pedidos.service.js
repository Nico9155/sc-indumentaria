import { pool } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';

function formatShortDateAR(date = new Date()) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date));
}

function normalizeTandaEstadoInput(rawEstado, archivadaFlag) {
  if (archivadaFlag === true) {
    return 'CERRADA';
  }
  const val = String(rawEstado || '').trim().toUpperCase();
  if (val === 'ABIERTA') return 'ABIERTA';
  if (val === 'PEDIDA' || val === 'PEDIDA AL PROVEEDOR') return 'PEDIDA';
  if (val === 'RECIBIDA') return 'RECIBIDA';
  if (val === 'CERRADA' || val === 'ARCHIVADA') return 'CERRADA';
  throw new AppError(
    `Estado de tanda inválido (${rawEstado}). Usá ABIERTA, PEDIDA, RECIBIDA o CERRADA.`,
    400
  );
}

function mapTandaEstadoToUi(dbEstado) {
  if (dbEstado === 'ABIERTA') return { estado: 'Abierta', archivada: false };
  if (dbEstado === 'PEDIDA') return { estado: 'Pedida al proveedor', archivada: false };
  if (dbEstado === 'RECIBIDA') return { estado: 'Recibida', archivada: false };
  // CERRADA representa una tanda recibida y archivada
  return { estado: 'Recibida', archivada: true };
}

function hydrateTandas(tandaRows, pedidoRows, impactedTandaIds = new Set()) {
  const pedidosByTanda = new Map();
  for (const row of pedidoRows) {
    const tid = Number(row.tanda_id);
    if (!pedidosByTanda.has(tid)) pedidosByTanda.set(tid, []);
    pedidosByTanda.get(tid).push(row);
  }

  return tandaRows.map((t) => {
    const tid = Number(t.id);
    const rows = pedidosByTanda.get(tid) || [];
    const uiStatus = mapTandaEstadoToUi(t.estado);

    // Agrupar pedidos por cliente normalizado manteniendo el orden de carga
    const clientGroups = new Map();
    for (const r of rows) {
      if (r.estado === 'CANCELADO') continue;
      const clientKey = r.cliente_nombre.trim().toLowerCase();
      const isOwnStock = r.cliente_nombre.trim().toUpperCase() === 'STOCK PROPIO';

      if (!clientGroups.has(clientKey)) {
        clientGroups.set(clientKey, {
          id: clientKey,
          cliente: r.cliente_nombre.trim(),
          esStockPropio: isOwnStock,
          cliente_telefono: r.cliente_telefono || null,
          items: [],
        });
      }

      const group = clientGroups.get(clientKey);
      group.items.push({
        id: Number(r.id),
        varianteId: Number(r.variante_id),
        productoId: Number(r.producto_id),
        nombreProducto: r.producto_nombre,
        color: r.color,
        talle: r.talle,
        cantidad: Number(r.cantidad),
        costoUnitario: Number(r.precio_costo),
        precioPactado: Number(r.precio_pactado),
        senia: Number(r.senia),
        estado: r.estado,
        ventaId: r.venta_id ? Number(r.venta_id) : null,
      });
    }

    const pedidosClientes = Array.from(clientGroups.values()).map((g) => ({
      ...g,
      entregado: g.items.length > 0 && g.items.every((it) => it.estado === 'ENTREGADO'),
    }));

    return {
      id: tid,
      nombre: t.nombre,
      proveedor: t.proveedor,
      estado_db: t.estado,
      estado: uiStatus.estado,
      archivada: uiStatus.archivada,
      stockImpactado: impactedTandaIds.has(tid),
      fechaCreacion: t.fecha_apertura,
      fecha_apertura: t.fecha_apertura,
      fecha_cierre: t.fecha_cierre,
      observaciones: t.observaciones,
      pedidosClientes,
    };
  });
}

async function getImpactedTandaIds(dbClient = pool, tandaIdFilter = null) {
  if (tandaIdFilter !== null) {
    const res = await dbClient.query(
      'SELECT 1 FROM movimientos_inventario WHERE motivo LIKE $1 LIMIT 1',
      [`[TANDA#${Number(tandaIdFilter)}]%`]
    );
    return res.rows.length > 0 ? new Set([Number(tandaIdFilter)]) : new Set();
  }

  const res = await dbClient.query(
    `SELECT DISTINCT (substring(motivo FROM '^\\[TANDA#([0-9]+)\\]'))::bigint AS tanda_id
     FROM movimientos_inventario
     WHERE motivo LIKE '[TANDA#%'`
  );
  const set = new Set();
  for (const r of res.rows) {
    if (r.tanda_id) set.add(Number(r.tanda_id));
  }
  return set;
}

async function getSingleHydratedTanda(tandaId, dbClient = pool) {
  const [tandaRes, pedidosRes, impactedSet] = await Promise.all([
    dbClient.query('SELECT * FROM tandas WHERE id = $1', [tandaId]),
    dbClient.query(
      `SELECT tp.*,
              pv.color,
              pv.talle,
              p.id AS producto_id,
              p.nombre AS producto_nombre,
              p.precio_costo
       FROM tanda_pedidos tp
       JOIN producto_variantes pv ON pv.id = tp.variante_id
       JOIN productos p ON p.id = pv.producto_id
       WHERE tp.tanda_id = $1
       ORDER BY tp.id ASC`,
      [tandaId]
    ),
    getImpactedTandaIds(dbClient, tandaId),
  ]);

  if (tandaRes.rows.length === 0) {
    throw new AppError('Tanda no encontrada.', 404);
  }

  return hydrateTandas(tandaRes.rows, pedidosRes.rows, impactedSet)[0];
}

/**
 * Lista todas las tandas con sus pedidos agrupados por cliente.
 */
export async function listTandas() {
  const [tandasRes, pedidosRes, impactedSet] = await Promise.all([
    pool.query(
      `SELECT *
       FROM tandas
       ORDER BY fecha_apertura DESC, id DESC`
    ),
    pool.query(
      `SELECT tp.*,
              pv.color,
              pv.talle,
              p.id AS producto_id,
              p.nombre AS producto_nombre,
              p.precio_costo
       FROM tanda_pedidos tp
       JOIN producto_variantes pv ON pv.id = tp.variante_id
       JOIN productos p ON p.id = pv.producto_id
       ORDER BY tp.id ASC`
    ),
    getImpactedTandaIds(pool),
  ]);

  return hydrateTandas(tandasRes.rows, pedidosRes.rows, impactedSet);
}

/**
 * Crea una nueva tanda abierta. Si no se envía nombre, genera "Tanda #N - DD/MM/YYYY".
 */
export async function createTanda({ nombre, proveedor, observaciones } = {}) {
  let cleanNombre = String(nombre || '').trim();
  if (!cleanNombre) {
    const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM tandas');
    const nextNum = countRes.rows[0].cnt + 1;
    cleanNombre = `Tanda #${nextNum} - ${formatShortDateAR()}`;
  }

  const cleanProveedor = String(proveedor || '').trim() || null;
  const cleanObs = String(observaciones || '').trim() || null;

  const insertRes = await pool.query(
    `INSERT INTO tandas (nombre, proveedor, estado, observaciones)
     VALUES ($1, $2, 'ABIERTA', $3)
     RETURNING *`,
    [cleanNombre, cleanProveedor, cleanObs]
  );

  return hydrateTandas(insertRes.rows, [])[0];
}

/**
 * Actualiza nombre, proveedor, observaciones o estado/archivado de una tanda.
 */
export async function updateTanda(tandaIdParam, payload = {}) {
  const tandaId = Number(tandaIdParam);
  if (!Number.isInteger(tandaId) || tandaId <= 0) {
    throw new AppError('ID de tanda inválido.', 400);
  }

  const existingRes = await pool.query('SELECT * FROM tandas WHERE id = $1', [tandaId]);
  const existing = existingRes.rows[0];
  if (!existing) {
    throw new AppError('Tanda no encontrada.', 404);
  }

  const nextNombre =
    payload.nombre !== undefined ? String(payload.nombre).trim() : existing.nombre;
  if (!nextNombre) {
    throw new AppError('El nombre de la tanda no puede quedar vacío.', 400);
  }

  const nextProveedor =
    payload.proveedor !== undefined
      ? String(payload.proveedor || '').trim() || null
      : existing.proveedor;
  const nextObs =
    payload.observaciones !== undefined
      ? String(payload.observaciones || '').trim() || null
      : existing.observaciones;

  let nextEstado = existing.estado;
  if (payload.estado !== undefined || payload.archivada !== undefined) {
    nextEstado = normalizeTandaEstadoInput(payload.estado, payload.archivada);
  }

  // Si pasa a CERRADA, asignar fecha_cierre >= fecha_apertura; si se reabre, limpiar fecha_cierre
  const isClosing = nextEstado === 'CERRADA';

  await pool.query(
    `UPDATE tandas
     SET nombre = $1,
         proveedor = $2,
         observaciones = $3,
         estado = $4,
         fecha_cierre = CASE
           WHEN $5::boolean THEN COALESCE(fecha_cierre, GREATEST(NOW(), fecha_apertura))
           ELSE NULL
         END
     WHERE id = $6`,
    [nextNombre, nextProveedor, nextObs, nextEstado, isClosing, tandaId]
  );

  return getSingleHydratedTanda(tandaId);
}

/**
 * Elimina una tanda solo si no tiene pedidos cargados (protegido también por ON DELETE RESTRICT).
 */
export async function deleteEmptyTanda(tandaIdParam) {
  const tandaId = Number(tandaIdParam);
  if (!Number.isInteger(tandaId) || tandaId <= 0) {
    throw new AppError('ID de tanda inválido.', 400);
  }

  const countRes = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM tanda_pedidos WHERE tanda_id = $1',
    [tandaId]
  );
  if (countRes.rows[0].cnt > 0) {
    throw new AppError(
      'No se puede eliminar una tanda con pedidos registrados. Podés archivarla o vaciar primero sus pedidos.',
      409
    );
  }

  const delRes = await pool.query(
    'DELETE FROM tandas WHERE id = $1 RETURNING id',
    [tandaId]
  );
  if (delRes.rows.length === 0) {
    throw new AppError('Tanda no encontrada.', 404);
  }

  return { id: tandaId };
}

/**
 * Agrega o acumula ítems al pedido de un cliente dentro de una tanda ABIERTA.
 */
export async function saveClientItemsInTanda(tandaIdParam, payload = {}) {
  const tandaId = Number(tandaIdParam);
  if (!Number.isInteger(tandaId) || tandaId <= 0) {
    throw new AppError('ID de tanda inválido.', 400);
  }

  const clienteNombre = String(
    payload.cliente_nombre ?? payload.cliente ?? ''
  ).trim();
  if (!clienteNombre) {
    throw new AppError('El nombre del cliente es obligatorio.', 400);
  }

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) {
    throw new AppError('Debés enviar al menos una prenda para el pedido.', 400);
  }

  const clienteTelefono = String(payload.cliente_telefono || '').trim() || null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const tandaRes = await client.query(
      'SELECT id, estado FROM tandas WHERE id = $1 FOR UPDATE',
      [tandaId]
    );
    const tanda = tandaRes.rows[0];
    if (!tanda) {
      throw new AppError('Tanda no encontrada.', 404);
    }
    if (tanda.estado !== 'ABIERTA') {
      throw new AppError(
        'Solo se pueden cargar o modificar pedidos cuando la tanda está Abierta.',
        409
      );
    }

    for (const item of rawItems) {
      const cantidad = Math.max(1, Math.trunc(Number(item.cantidad) || 1));

      // Resolver variante por ID directo o por (productoId + color + talle)
      let varRow = null;
      const explicitVarId = Number(item.variante_id ?? item.varianteId);
      if (Number.isInteger(explicitVarId) && explicitVarId > 0) {
        const vRes = await client.query(
          `SELECT pv.id, p.precio_minorista
           FROM producto_variantes pv
           JOIN productos p ON p.id = pv.producto_id
           WHERE pv.id = $1`,
          [explicitVarId]
        );
        varRow = vRes.rows[0];
      } else if (item.productoId && item.color && item.talle) {
        const vRes = await client.query(
          `SELECT pv.id, p.precio_minorista
           FROM producto_variantes pv
           JOIN productos p ON p.id = pv.producto_id
           WHERE pv.producto_id = $1
             AND LOWER(TRIM(pv.color)) = LOWER(TRIM($2))
             AND LOWER(TRIM(pv.talle)) = LOWER(TRIM($3))
           LIMIT 1`,
          [Number(item.productoId), String(item.color), String(item.talle)]
        );
        varRow = vRes.rows[0];
      }

      if (!varRow) {
        throw new AppError('No se encontró la variante seleccionada para el pedido.', 404);
      }

      const varianteId = Number(varRow.id);
      const precioPactado =
        item.precio_pactado !== undefined
          ? Math.max(0, Number(item.precio_pactado) || 0)
          : Number(varRow.precio_minorista);
      const senia = Math.max(0, Number(item.senia) || 0);

      // Si el mismo cliente ya tenía esa misma variante PENDIENTE en la tanda, acumular cantidad
      const existingItem = await client.query(
        `SELECT id, cantidad
         FROM tanda_pedidos
         WHERE tanda_id = $1
           AND variante_id = $2
           AND LOWER(TRIM(cliente_nombre)) = LOWER(TRIM($3))
           AND estado = 'PENDIENTE'
         LIMIT 1
         FOR UPDATE`,
        [tandaId, varianteId, clienteNombre]
      );

      if (existingItem.rows.length > 0) {
        const rowId = existingItem.rows[0].id;
        await client.query(
          'UPDATE tanda_pedidos SET cantidad = cantidad + $1 WHERE id = $2',
          [cantidad, rowId]
        );
      } else {
        await client.query(
          `INSERT INTO tanda_pedidos (
             tanda_id, variante_id, cliente_nombre, cliente_telefono,
             cantidad, senia, precio_pactado, estado
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDIENTE')`,
          [
            tandaId,
            varianteId,
            clienteNombre,
            clienteTelefono,
            cantidad,
            senia,
            precioPactado,
          ]
        );
      }
    }

    const hydrated = await getSingleHydratedTanda(tandaId, client);
    await client.query('COMMIT');
    return hydrated;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Alterna (o fija) el estado ENTREGADO / PENDIENTE de los ítems de un cliente en la tanda.
 * Al revertir a PENDIENTE limpia venta_id = NULL para cumplir chk_tanda_pedidos_venta_solo_entregado.
 */
export async function toggleClientDeliveryInTanda(tandaIdParam, { cliente, entregado } = {}) {
  const tandaId = Number(tandaIdParam);
  const cleanClient = String(cliente || '').trim();
  if (!Number.isInteger(tandaId) || tandaId <= 0 || !cleanClient) {
    throw new AppError('Datos de tanda o cliente inválidos.', 400);
  }

  const currentRes = await pool.query(
    `SELECT id, estado
     FROM tanda_pedidos
     WHERE tanda_id = $1
       AND LOWER(TRIM(cliente_nombre)) = LOWER(TRIM($2))
       AND estado <> 'CANCELADO'`,
    [tandaId, cleanClient]
  );

  if (currentRes.rows.length === 0) {
    throw new AppError('No se encontraron pedidos para ese cliente en la tanda.', 404);
  }

  const allDeliveredNow = currentRes.rows.every((r) => r.estado === 'ENTREGADO');
  const targetDelivered =
    typeof entregado === 'boolean' ? entregado : !allDeliveredNow;
  const nextEstado = targetDelivered ? 'ENTREGADO' : 'PENDIENTE';

  if (nextEstado === 'PENDIENTE') {
    await pool.query(
      `UPDATE tanda_pedidos
       SET estado = 'PENDIENTE', venta_id = NULL
       WHERE tanda_id = $1
         AND LOWER(TRIM(cliente_nombre)) = LOWER(TRIM($2))
         AND estado <> 'CANCELADO'`,
      [tandaId, cleanClient]
    );
  } else {
    await pool.query(
      `UPDATE tanda_pedidos
       SET estado = 'ENTREGADO'
       WHERE tanda_id = $1
         AND LOWER(TRIM(cliente_nombre)) = LOWER(TRIM($2))
         AND estado <> 'CANCELADO'`,
      [tandaId, cleanClient]
    );
  }

  return getSingleHydratedTanda(tandaId);
}

/**
 * Elimina un ítem puntual de una tanda ABIERTA.
 */
export async function removeSingleItemFromTanda(tandaIdParam, itemIdParam) {
  const tandaId = Number(tandaIdParam);
  const itemId = Number(itemIdParam);
  if (!Number.isInteger(tandaId) || tandaId <= 0 || !Number.isInteger(itemId) || itemId <= 0) {
    throw new AppError('Identificador de tanda o ítem inválido.', 400);
  }

  const tandaRes = await pool.query('SELECT estado FROM tandas WHERE id = $1', [tandaId]);
  if (tandaRes.rows.length === 0) {
    throw new AppError('Tanda no encontrada.', 404);
  }
  if (tandaRes.rows[0].estado !== 'ABIERTA') {
    throw new AppError('Solo se pueden quitar ítems de una tanda Abierta.', 409);
  }

  await pool.query(
    'DELETE FROM tanda_pedidos WHERE id = $1 AND tanda_id = $2',
    [itemId, tandaId]
  );

  return getSingleHydratedTanda(tandaId);
}

/**
 * Elimina todos los ítems de un cliente dentro de una tanda ABIERTA.
 */
export async function removeClientFromTanda(tandaIdParam, clienteParam) {
  const tandaId = Number(tandaIdParam);
  const cleanClient = String(clienteParam || '').trim();
  if (!Number.isInteger(tandaId) || tandaId <= 0 || !cleanClient) {
    throw new AppError('Datos de tanda o cliente inválidos.', 400);
  }

  const tandaRes = await pool.query('SELECT estado FROM tandas WHERE id = $1', [tandaId]);
  if (tandaRes.rows.length === 0) {
    throw new AppError('Tanda no encontrada.', 404);
  }
  if (tandaRes.rows[0].estado !== 'ABIERTA') {
    throw new AppError('Solo se pueden eliminar pedidos de una tanda Abierta.', 409);
  }

  await pool.query(
    `DELETE FROM tanda_pedidos
     WHERE tanda_id = $1
       AND LOWER(TRIM(cliente_nombre)) = LOWER(TRIM($2))`,
    [tandaId, cleanClient]
  );

  return getSingleHydratedTanda(tandaId);
}

/**
 * Ingresa de forma atómica e idempotente toda la mercadería de 'STOCK PROPIO'
 * de una tanda RECIBIDA al inventario real, registrando los movimientos ENTRADA.
 */
export async function impactOwnStockFromTanda(tandaIdParam, userId) {
  const tandaId = Number(tandaIdParam);
  if (!Number.isInteger(tandaId) || tandaId <= 0) {
    throw new AppError('ID de tanda inválido.', 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const tandaRes = await client.query(
      'SELECT * FROM tandas WHERE id = $1 FOR UPDATE',
      [tandaId]
    );
    const tanda = tandaRes.rows[0];
    if (!tanda) {
      throw new AppError('Tanda no encontrada.', 404);
    }

    if (tanda.estado !== 'RECIBIDA' && tanda.estado !== 'CERRADA') {
      throw new AppError(
        'Primero debés marcar la tanda como Recibida antes de ingresar su mercadería al stock.',
        409
      );
    }

    const markerPrefix = `[TANDA#${tandaId}]`;
    const alreadyImpacted = await client.query(
      'SELECT 1 FROM movimientos_inventario WHERE motivo LIKE $1 LIMIT 1',
      [`${markerPrefix}%`]
    );
    if (alreadyImpacted.rows.length > 0) {
      throw new AppError(
        'El Stock Propio de esta tanda ya fue ingresado al inventario anteriormente.',
        409
      );
    }

    const ownItemsRes = await client.query(
      `SELECT variante_id, cantidad
       FROM tanda_pedidos
       WHERE tanda_id = $1
         AND UPPER(TRIM(cliente_nombre)) = 'STOCK PROPIO'
         AND estado <> 'CANCELADO'`,
      [tandaId]
    );

    if (ownItemsRes.rows.length === 0) {
      throw new AppError(
        'Esta tanda no contiene prendas cargadas para Stock Propio.',
        400
      );
    }

    const qtyByVariant = new Map();
    let totalUnits = 0;
    for (const row of ownItemsRes.rows) {
      const vid = Number(row.variante_id);
      const qty = Number(row.cantidad);
      qtyByVariant.set(vid, (qtyByVariant.get(vid) || 0) + qty);
      totalUnits += qty;
    }

    const sortedVarIds = Array.from(qtyByVariant.keys()).sort((a, b) => a - b);
    const motivoText = `${markerPrefix} Ingreso por recepción de ${tanda.nombre}`;

    for (const varId of sortedVarIds) {
      const qty = qtyByVariant.get(varId);
      const lockVar = await client.query(
        'SELECT stock FROM producto_variantes WHERE id = $1 FOR UPDATE',
        [varId]
      );
      if (lockVar.rows.length === 0) continue;

      const stockAnterior = Number(lockVar.rows[0].stock);
      const stockNuevo = stockAnterior + qty;

      await client.query(
        'UPDATE producto_variantes SET stock = $1 WHERE id = $2',
        [stockNuevo, varId]
      );

      await client.query(
        `INSERT INTO movimientos_inventario (
           variante_id, usuario_id, tipo, cantidad,
           stock_anterior, stock_nuevo, motivo
         )
         VALUES ($1, $2, 'ENTRADA', $3, $4, $5, $6)`,
        [varId, userId, qty, stockAnterior, stockNuevo, motivoText]
      );
    }

    // Marcar los ítems de Stock Propio como recibidos/entregados en la tanda
    await client.query(
      `UPDATE tanda_pedidos
       SET estado = 'ENTREGADO'
       WHERE tanda_id = $1
         AND UPPER(TRIM(cliente_nombre)) = 'STOCK PROPIO'
         AND estado <> 'CANCELADO'`,
      [tandaId]
    );

    const hydrated = await getSingleHydratedTanda(tandaId, client);
    await client.query('COMMIT');

    return {
      tanda: hydrated,
      unidadesIngresadas: totalUnits,
      variantesActualizadas: sortedVarIds.length,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
