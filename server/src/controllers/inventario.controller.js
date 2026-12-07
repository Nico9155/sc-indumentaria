import {
  listInventoryMovements,
  applyBatchStockAdjustments,
} from '../services/inventario.service.js';

export async function getMovements(req, res) {
  const movimientos = await listInventoryMovements({
    limit: req.query.limit,
  });

  res.json({
    status: 'ok',
    movimientos,
  });
}

export async function createBatchAdjustments(req, res) {
  const { changes, motivo, esEntrada } = req.body || {};
  const result = await applyBatchStockAdjustments(
    { changes, motivo, esEntrada },
    req.user.id
  );

  res.json({
    status: 'ok',
    ...result,
  });
}
