import {
  createCategory,
  updateCategoryById,
  toggleCategoryActiveStatus,
} from '../services/productos.service.js';

export async function createCategoria(req, res) {
  const categoria = await createCategory(req.body || {});
  res.status(201).json({
    status: 'ok',
    categoria,
  });
}

export async function updateCategoria(req, res) {
  const categoria = await updateCategoryById(req.params.id, req.body || {});
  res.json({
    status: 'ok',
    categoria,
  });
}

export async function toggleCategoriaActiva(req, res) {
  const categoria = await toggleCategoryActiveStatus(
    req.params.id,
    req.body?.activa
  );
  res.json({
    status: 'ok',
    categoria,
  });
}
