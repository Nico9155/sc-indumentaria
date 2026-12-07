import {
  listTandas,
  createTanda,
  updateTanda,
  deleteEmptyTanda,
  saveClientItemsInTanda,
  toggleClientDeliveryInTanda,
  removeSingleItemFromTanda,
  removeClientFromTanda,
  impactOwnStockFromTanda,
} from '../services/pedidos.service.js';

export async function getAllTandas(_req, res) {
  const tandas = await listTandas();
  res.json({
    status: 'ok',
    tandas,
  });
}

export async function postCreateTanda(req, res) {
  const tanda = await createTanda(req.body || {});
  res.status(201).json({
    status: 'ok',
    tanda,
  });
}

export async function patchUpdateTanda(req, res) {
  const tanda = await updateTanda(req.params.id, req.body || {});
  res.json({
    status: 'ok',
    tanda,
  });
}

export async function deleteTandaById(req, res) {
  const deleted = await deleteEmptyTanda(req.params.id);
  res.json({
    status: 'ok',
    deleted,
  });
}

export async function postClientItems(req, res) {
  const tanda = await saveClientItemsInTanda(req.params.id, req.body || {});
  res.status(201).json({
    status: 'ok',
    tanda,
  });
}

export async function patchClientDelivery(req, res) {
  const tanda = await toggleClientDeliveryInTanda(req.params.id, req.body || {});
  res.json({
    status: 'ok',
    tanda,
  });
}

export async function deleteClientItem(req, res) {
  const tanda = await removeSingleItemFromTanda(
    req.params.id,
    req.params.itemId
  );
  res.json({
    status: 'ok',
    tanda,
  });
}

export async function deleteClientOrder(req, res) {
  const cliente = req.body?.cliente || req.query?.cliente;
  const tanda = await removeClientFromTanda(req.params.id, cliente);
  res.json({
    status: 'ok',
    tanda,
  });
}

export async function postImpactOwnStock(req, res) {
  const result = await impactOwnStockFromTanda(req.params.id, req.user.id);
  res.json({
    status: 'ok',
    ...result,
  });
}
