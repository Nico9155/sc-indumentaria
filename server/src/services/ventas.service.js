import { pool } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';

function roundMoney(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function normalizePriceType(rawType) {
  const val = String(rawType || '').trim().toUpperCase();
  if (val === 'NORMAL' || val === 'MINORISTA') return 'MINORISTA';
  if (val === 'MAYORISTA') return 'MAYORISTA';
  if (val === 'PERSONALIZADO' || val === 'CUSTOM') return 'CUSTOM';
  throw new AppError(
    `Tipo de precio inválido (${rawType}). Usá MINORISTA, MAYORISTA o CUSTOM.`,
    400
  );
}

function formatPriceTypeUi(dbType) {
  if (dbType === 'MINORISTA') return 'Normal';
  if (dbType === 'MAYORISTA') return 'Mayorista';
  return 'Personalizado';
}

function formatSaleWithItems(saleRow, itemRows) {
  const detalleVentas = itemRows.map((it) => ({
    id: Number(it.id),
    venta_id: Number(it.venta_id),
    producto_id: Number(it.producto_id),
    producto_nombre: it.producto_nombre,
    variante_id: Number(it.variante_id),
    color: it.color,
    talle: it.talle,
    cantidad: Number(it.cantidad),
    tipo_precio_db: it.tipo_precio,
    tipo_precio: formatPriceTypeUi(it.tipo_precio),
    costo_unitario: Number(it.costo_unitario),
    precio_unitario: Number(it.precio_unitario),
    subtotal: Number(it.subtotal),
  }));

  const total = Number(saleRow.total);
  const costoTotal = roundMoney(
    detalleVentas.reduce((acc, d) => acc + d.costo_unitario * d.cantidad, 0)
  );
  const gananciaNeta = roundMoney(total - costoTotal);

  return {
    id: Number(saleRow.id),
    fecha: saleRow.created_at,
    estado: saleRow.estado,
    medio_pago_id: Number(saleRow.medio_pago_id),
    medio_pago: saleRow.medio_pago_nombre,
    cliente_nombre: saleRow.cliente_nombre,
    cliente_nota:
      saleRow.cliente_nombre || saleRow.observaciones || 'Venta mostrador',
    observaciones: saleRow.observaciones,
    usuario_id: Number(saleRow.usuario_id),
    usuario_nombre: saleRow.usuario_nombre || null,
    total,
    costo_total: costoTotal,
    ganancia_neta: gananciaNeta,
    detalle_ventas: detalleVentas,
  };
}

/**
 * Lista los medios de pago activos configurados en la base de datos.
 */
export async function listPaymentMethods() {
  const { rows } = await pool.query(
    `SELECT id, nombre, activo
     FROM medios_pago
     WHERE activo = TRUE
     ORDER BY id ASC`
  );

  return rows.map((r) => ({
    id: Number(r.id),
    nombre: r.nombre,
    activo: r.activo,
  }));
}

/**
 * Lista el historial de ventas con sus ítems y snapshot histórico de costos y ganancias.
 */
export async function listSales({ limit = 200 } = {}) {
  const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 200));

  const salesRes = await pool.query(
    `SELECT v.id,
            v.usuario_id,
            v.medio_pago_id,
            v.cliente_nombre,
            v.total,
            v.estado,
            v.observaciones,
            v.created_at,
            mp.nombre AS medio_pago_nombre,
            u.nombre AS usuario_nombre
     FROM ventas v
     JOIN medios_pago mp ON mp.id = v.medio_pago_id
     JOIN usuarios u ON u.id = v.usuario_id
     ORDER BY v.created_at DESC, v.id DESC
     LIMIT $1`,
    [safeLimit]
  );

  if (salesRes.rows.length === 0) {
    return [];
  }

  const saleIds = salesRes.rows.map((r) => Number(r.id));
  const itemsRes = await pool.query(
    `SELECT vi.id,
            vi.venta_id,
            vi.variante_id,
            vi.cantidad,
            vi.tipo_precio,
            vi.costo_unitario,
            vi.precio_unitario,
            vi.subtotal,
            pv.color,
            pv.talle,
            p.id AS producto_id,
            p.nombre AS producto_nombre
     FROM venta_items vi
     JOIN producto_variantes pv ON pv.id = vi.variante_id
     JOIN productos p ON p.id = pv.producto_id
     WHERE vi.venta_id = ANY($1::bigint[])
     ORDER BY vi.id ASC`,
    [saleIds]
  );

  const itemsBySale = new Map();
  for (const row of itemsRes.rows) {
    const vid = Number(row.venta_id);
    if (!itemsBySale.has(vid)) itemsBySale.set(vid, []);
    itemsBySale.get(vid).push(row);
  }

  return salesRes.rows.map((s) =>
    formatSaleWithItems(s, itemsBySale.get(Number(s.id)) || [])
  );
}

/**
 * Registra una venta en transacción SQL atómica:
 * 1. Bloquea variantes involucradas (FOR UPDATE en orden de ID).
 * 2. Verifica stock disponible real.
 * 3. Toma el costo histórico (precio_costo) directo de PostgreSQL.
 * 4. Registra cabecera (ventas), líneas (venta_items), descuenta stock y audita SALIDA.
 */
export async function createSaleTransaction(payload, userId) {
  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) {
    throw new AppError('El ticket de venta debe tener al menos un ítem.', 400);
  }

  // Validar ítems y acumular cantidad total requerida por variante
  const qtyByVariant = new Map();
  const parsedItems = rawItems.map((it) => {
    const varianteId = Number(it.variante_id ?? it.varianteId);
    const cantidad = Math.trunc(Number(it.cantidad));
    if (!Number.isInteger(varianteId) || varianteId <= 0) {
      throw new AppError('Variante inválida en el ticket de venta.', 400);
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new AppError('La cantidad de cada ítem debe ser mayor a cero.', 400);
    }

    const tipoPrecio = normalizePriceType(it.tipo_precio);
    qtyByVariant.set(varianteId, (qtyByVariant.get(varianteId) || 0) + cantidad);

    return {
      varianteId,
      cantidad,
      tipoPrecio,
      customPrice: it.precio_unitario,
    };
  });

  const sortedVarIds = Array.from(qtyByVariant.keys()).sort((a, b) => a - b);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Resolver medio de pago (por ID numérico o nombre)
    let medioPagoRow = null;
    if (payload.medio_pago_id) {
      const mpRes = await client.query(
        'SELECT id, nombre FROM medios_pago WHERE id = $1 AND activo = TRUE',
        [Number(payload.medio_pago_id)]
      );
      medioPagoRow = mpRes.rows[0];
    } else if (payload.medio_pago) {
      const mpRes = await client.query(
        'SELECT id, nombre FROM medios_pago WHERE LOWER(TRIM(nombre)) = LOWER(TRIM($1)) AND activo = TRUE',
        [String(payload.medio_pago)]
      );
      medioPagoRow = mpRes.rows[0];
    }

    if (!medioPagoRow) {
      throw new AppError('Medio de pago inválido o inactivo.', 400);
    }

    // 2. Bloquear todas las variantes del ticket en orden ascendente de ID
    const lockRes = await client.query(
      `SELECT pv.id,
              pv.stock,
              pv.color,
              pv.talle,
              pv.activa,
              p.id AS producto_id,
              p.nombre AS producto_nombre,
              p.precio_costo,
              p.precio_minorista,
              p.precio_mayorista,
              p.activo AS producto_activo
       FROM producto_variantes pv
       JOIN productos p ON p.id = pv.producto_id
       WHERE pv.id = ANY($1::bigint[])
       ORDER BY pv.id ASC
       FOR UPDATE OF pv`,
      [sortedVarIds]
    );

    const variantMap = new Map(lockRes.rows.map((r) => [Number(r.id), r]));

    for (const varId of sortedVarIds) {
      const dbVar = variantMap.get(varId);
      if (!dbVar) {
        throw new AppError(`La variante con ID ${varId} no existe.`, 404);
      }
      if (!dbVar.activa || !dbVar.producto_activo) {
        throw new AppError(
          `El producto "${dbVar.producto_nombre}" (${dbVar.color} · ${dbVar.talle}) se encuentra inactivo.`,
          409
        );
      }
      const needed = qtyByVariant.get(varId);
      const available = Number(dbVar.stock);
      if (available < needed) {
        throw new AppError(
          `Stock insuficiente para ${dbVar.producto_nombre} (${dbVar.color} · Talle ${dbVar.talle}). Disponible: ${available} u.`,
          409
        );
      }
    }

    // 3. Calcular precios, costos snapshot y subtotales exactos
    const preparedLines = parsedItems.map((it) => {
      const dbVar = variantMap.get(it.varianteId);
      const costoUnitario = roundMoney(dbVar.precio_costo);

      let precioUnitario = 0;
      if (it.tipoPrecio === 'MINORISTA') {
        precioUnitario = roundMoney(dbVar.precio_minorista);
      } else if (it.tipoPrecio === 'MAYORISTA') {
        if (dbVar.precio_mayorista === null || Number(dbVar.precio_mayorista) <= 0) {
          throw new AppError(
            `El producto "${dbVar.producto_nombre}" no tiene precio mayorista configurado.`,
            400
          );
        }
        precioUnitario = roundMoney(dbVar.precio_mayorista);
      } else {
        const parsedCustom = Number(it.customPrice);
        if (!Number.isFinite(parsedCustom) || parsedCustom < 0) {
          throw new AppError('El precio personalizado debe ser un monto mayor o igual a 0.', 400);
        }
        precioUnitario = roundMoney(parsedCustom);
      }

      const subtotal = roundMoney(it.cantidad * precioUnitario);

      return {
        varianteId: it.varianteId,
        cantidad: it.cantidad,
        tipoPrecio: it.tipoPrecio,
        costoUnitario,
        precioUnitario,
        subtotal,
        dbVar,
      };
    });

    const totalVenta = roundMoney(
      preparedLines.reduce((acc, l) => acc + l.subtotal, 0)
    );

    const clienteNombre =
      String(payload.cliente_nombre ?? payload.cliente_nota ?? '').trim() || null;
    const observaciones = String(payload.observaciones || '').trim() || null;

    // 4. Insertar cabecera de venta
    const saleInsert = await client.query(
      `INSERT INTO ventas (
         usuario_id, medio_pago_id, cliente_nombre, total, estado, observaciones
       )
       VALUES ($1, $2, $3, $4, 'COMPLETADA', $5)
       RETURNING *`,
      [userId, medioPagoRow.id, clienteNombre, totalVenta, observaciones]
    );
    const saleRow = saleInsert.rows[0];
    const ventaId = Number(saleRow.id);

    // 5. Insertar ítems del ticket con snapshot histórico
    const insertedItems = [];
    for (const line of preparedLines) {
      const itemInsert = await client.query(
        `INSERT INTO venta_items (
           venta_id, variante_id, cantidad, tipo_precio,
           costo_unitario, precio_unitario, subtotal
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          ventaId,
          line.varianteId,
          line.cantidad,
          line.tipoPrecio,
          line.costoUnitario,
          line.precioUnitario,
          line.subtotal,
        ]
      );

      insertedItems.push({
        ...itemInsert.rows[0],
        color: line.dbVar.color,
        talle: line.dbVar.talle,
        producto_id: line.dbVar.producto_id,
        producto_nombre: line.dbVar.producto_nombre,
      });
    }

    // 6. Descontar stock y registrar movimiento SALIDA por cada variante afectada
    for (const varId of sortedVarIds) {
      const dbVar = variantMap.get(varId);
      const qtySold = qtyByVariant.get(varId);
      const stockAnterior = Number(dbVar.stock);
      const stockNuevo = stockAnterior - qtySold;

      await client.query(
        'UPDATE producto_variantes SET stock = $1 WHERE id = $2',
        [stockNuevo, varId]
      );

      await client.query(
        `INSERT INTO movimientos_inventario (
           variante_id, venta_id, usuario_id, tipo, cantidad,
           stock_anterior, stock_nuevo, motivo
         )
         VALUES ($1, $2, $3, 'SALIDA', $4, $5, $6, $7)`,
        [
          varId,
          ventaId,
          userId,
          qtySold,
          stockAnterior,
          stockNuevo,
          `Salida por venta #${ventaId}`,
        ]
      );
    }

    await client.query('COMMIT');

    return formatSaleWithItems(
      {
        ...saleRow,
        medio_pago_nombre: medioPagoRow.nombre,
      },
      insertedItems
    );
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Anula una venta (nunca se borra físicamente) y restituye el stock automáticamente.
 */
export async function voidSaleTransaction(ventaIdParam, { motivo } = {}, userId) {
  const ventaId = Number(ventaIdParam);
  if (!Number.isInteger(ventaId) || ventaId <= 0) {
    throw new AppError('ID de venta inválido.', 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const saleRes = await client.query(
      'SELECT * FROM ventas WHERE id = $1 FOR UPDATE',
      [ventaId]
    );
    const sale = saleRes.rows[0];
    if (!sale) {
      throw new AppError('Venta no encontrada.', 404);
    }
    if (sale.estado === 'ANULADA') {
      throw new AppError('Esta venta ya fue anulada anteriormente.', 409);
    }

    const itemsRes = await client.query(
      'SELECT variante_id, cantidad FROM venta_items WHERE venta_id = $1',
      [ventaId]
    );

    const qtyByVariant = new Map();
    for (const it of itemsRes.rows) {
      const vid = Number(it.variante_id);
      qtyByVariant.set(vid, (qtyByVariant.get(vid) || 0) + Number(it.cantidad));
    }

    const sortedVarIds = Array.from(qtyByVariant.keys()).sort((a, b) => a - b);

    for (const varId of sortedVarIds) {
      const lockVar = await client.query(
        'SELECT stock FROM producto_variantes WHERE id = $1 FOR UPDATE',
        [varId]
      );
      const stockAnterior = Number(lockVar.rows[0].stock);
      const qtyReturned = qtyByVariant.get(varId);
      const stockNuevo = stockAnterior + qtyReturned;

      await client.query(
        'UPDATE producto_variantes SET stock = $1 WHERE id = $2',
        [stockNuevo, varId]
      );

      await client.query(
        `INSERT INTO movimientos_inventario (
           variante_id, venta_id, usuario_id, tipo, cantidad,
           stock_anterior, stock_nuevo, motivo
         )
         VALUES ($1, $2, $3, 'ENTRADA', $4, $5, $6, $7)`,
        [
          varId,
          ventaId,
          userId,
          qtyReturned,
          stockAnterior,
          stockNuevo,
          String(motivo || '').trim() || `Restitución de stock por anulación de venta #${ventaId}`,
        ]
      );
    }

    // Desvincular pedidos de tanda si alguno apuntaba a este ticket
    await client.query(
      'UPDATE tanda_pedidos SET venta_id = NULL WHERE venta_id = $1',
      [ventaId]
    );

    const noteSuffix = String(motivo || '').trim()
      ? ` [ANULADA: ${String(motivo).trim()}]`
      : ' [ANULADA]';

    const updatedRes = await client.query(
      `UPDATE ventas
       SET estado = 'ANULADA',
           observaciones = COALESCE(observaciones, '') || $2
       WHERE id = $1
       RETURNING id, estado, observaciones, updated_at`,
      [ventaId, noteSuffix]
    );

    await client.query('COMMIT');

    return {
      id: Number(updatedRes.rows[0].id),
      estado: updatedRes.rows[0].estado,
      observaciones: updatedRes.rows[0].observaciones,
      updated_at: updatedRes.rows[0].updated_at,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Resumen financiero acumulado ("stock de dinero") y corte del día en hora de Argentina,
 * contabilizando exclusivamente ventas con estado = 'COMPLETADA'.
 */
export async function getFinancialSummary() {
  const [totalsRes, byPaymentRes] = await Promise.all([
    pool.query(
      `WITH ventas_calculadas AS (
         SELECT v.id,
                v.total,
                v.created_at,
                COALESCE(SUM(vi.cantidad * vi.costo_unitario), 0) AS costo_venta
         FROM ventas v
         LEFT JOIN venta_items vi ON vi.venta_id = v.id
         WHERE v.estado = 'COMPLETADA'
         GROUP BY v.id
       )
       SELECT
         COUNT(*)::int AS cantidad_ventas,
         COALESCE(SUM(total), 0)::numeric(12,2) AS total_recaudado,
         COALESCE(SUM(costo_venta), 0)::numeric(12,2) AS total_costos,
         COALESCE(SUM(total - costo_venta), 0)::numeric(12,2) AS ganancia_neta,
         COUNT(*) FILTER (
           WHERE (created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date =
                 (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
         )::int AS ventas_hoy,
         COALESCE(SUM(total) FILTER (
           WHERE (created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date =
                 (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
         ), 0)::numeric(12,2) AS recaudado_hoy,
         COALESCE(SUM(total - costo_venta) FILTER (
           WHERE (created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date =
                 (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
         ), 0)::numeric(12,2) AS ganancia_hoy
       FROM ventas_calculadas`
    ),
    pool.query(
      `SELECT mp.id,
              mp.nombre,
              COUNT(v.id)::int AS cantidad_ventas,
              COALESCE(SUM(v.total), 0)::numeric(12,2) AS total_recaudado
       FROM medios_pago mp
       LEFT JOIN ventas v
         ON v.medio_pago_id = mp.id AND v.estado = 'COMPLETADA'
       WHERE mp.activo = TRUE
       GROUP BY mp.id, mp.nombre
       ORDER BY mp.id ASC`
    ),
  ]);

  const t = totalsRes.rows[0];
  const totalRecaudado = Number(t.total_recaudado);
  const totalCostos = Number(t.total_costos);
  const gananciaNeta = Number(t.ganancia_neta);
  const margenPct =
    totalRecaudado > 0 ? Math.round((gananciaNeta / totalRecaudado) * 100) : 0;

  return {
    cantidad_ventas: t.cantidad_ventas,
    total_recaudado: totalRecaudado,
    total_costos: totalCostos,
    ganancia_neta: gananciaNeta,
    margen_pct: margenPct,
    hoy: {
      cantidad_ventas: t.ventas_hoy,
      recaudado: Number(t.recaudado_hoy),
      ganancia_neta: Number(t.ganancia_hoy),
    },
    por_medio_pago: byPaymentRes.rows.map((r) => ({
      medio_pago_id: Number(r.id),
      medio_pago: r.nombre,
      cantidad_ventas: r.cantidad_ventas,
      total_recaudado: Number(r.total_recaudado),
    })),
  };
}
