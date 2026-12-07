import {
  getPublicCatalog,
  getAdminCatalog,
  createProductWithVariants,
  updateProductById,
  toggleProductActiveStatus,
} from '../services/productos.service.js';

export async function listPublicCatalog(_req, res) {
  const { categorias, productos } = await getPublicCatalog();
  res.json({
    status: 'ok',
    categorias,
    productos,
  });
}

export async function listAdminCatalog(_req, res) {
  const { categorias, productos } = await getAdminCatalog();
  res.json({
    status: 'ok',
    categorias,
    productos,
  });
}

export async function createProduct(req, res) {
  const producto = await createProductWithVariants(req.body || {}, req.user.id);
  res.status(201).json({
    status: 'ok',
    producto,
  });
}

export async function updateProduct(req, res) {
  const producto = await updateProductById(req.params.id, req.body || {});
  res.json({
    status: 'ok',
    producto,
  });
}

export async function toggleProductActive(req, res) {
  const producto = await toggleProductActiveStatus(
    req.params.id,
    req.body?.activo
  );
  res.json({
    status: 'ok',
    producto,
  });
}
