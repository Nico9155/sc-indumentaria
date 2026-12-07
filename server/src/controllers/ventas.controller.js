import {
  listPaymentMethods,
  listSales,
  createSaleTransaction,
  voidSaleTransaction,
  getFinancialSummary,
} from '../services/ventas.service.js';

export async function getPaymentMethods(_req, res) {
  const medios_pago = await listPaymentMethods();
  res.json({
    status: 'ok',
    medios_pago,
  });
}

export async function getSales(req, res) {
  const ventas = await listSales({ limit: req.query.limit });
  res.json({
    status: 'ok',
    ventas,
  });
}

export async function getSummary(_req, res) {
  const resumen = await getFinancialSummary();
  res.json({
    status: 'ok',
    resumen,
  });
}

export async function createSale(req, res) {
  const venta = await createSaleTransaction(req.body || {}, req.user.id);
  res.status(201).json({
    status: 'ok',
    venta,
  });
}

export async function voidSale(req, res) {
  const venta = await voidSaleTransaction(
    req.params.id,
    req.body || {},
    req.user.id
  );
  res.json({
    status: 'ok',
    venta,
  });
}
