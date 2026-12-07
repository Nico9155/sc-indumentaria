import { Router } from 'express';
import {
  listPublicCatalog,
  listAdminCatalog,
  createProduct,
  updateProduct,
  toggleProductActive,
} from '../controllers/productos.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/productos:
 *   get:
 *     tags:
 *       - Productos
 *     summary: Obtener catálogo público (categorías y productos activos)
 *     description: Devuelve las categorías activas y todos los productos activos con sus colores, imágenes y variantes en ARS. Omite estrictamente los precios de costo.
 *     responses:
 *       200:
 *         description: Catálogo público obtenido con éxito
 */
router.get('/', listPublicCatalog);

/**
 * @openapi
 * /api/productos/admin:
 *   get:
 *     tags:
 *       - Productos
 *     summary: Obtener catálogo completo para administración (incluye costos e inactivos)
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Catálogo completo de administración
 *       401:
 *         description: No autorizado
 */
router.get('/admin', requireAuth, listAdminCatalog);

/**
 * @openapi
 * /api/productos:
 *   post:
 *     tags:
 *       - Productos
 *     summary: Crear un nuevo producto con variantes e imágenes por color
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nombre
 *               - categoria_id
 *               - variantes
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Campera Trucker Gabardina
 *               codigo:
 *                 type: string
 *                 example: SC-CAM-01
 *               categoria_id:
 *                 type: integer
 *                 example: 3
 *               descripcion:
 *                 type: string
 *               precio_costo:
 *                 type: number
 *                 example: 30000
 *               precio_minorista:
 *                 type: number
 *                 example: 48000
 *               precio_mayorista:
 *                 type: number
 *                 nullable: true
 *                 example: 42000
 *               min_mayorista:
 *                 type: integer
 *                 example: 5
 *               variantes:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     color:
 *                       type: string
 *                       example: Negro
 *                     color_hex:
 *                       type: string
 *                       example: "#111827"
 *                     talle:
 *                       type: string
 *                       example: L
 *                     stock:
 *                       type: integer
 *                       example: 5
 *                     imagen_url:
 *                       type: string
 *                       example: /productos/remera-algodon-negro.jpg
 *     responses:
 *       201:
 *         description: Producto y variantes creados en transacción atómica
 */
router.post('/', requireAuth, createProduct);

/**
 * @openapi
 * /api/productos/{id}:
 *   put:
 *     tags:
 *       - Productos
 *     summary: Actualizar datos y precios de un producto
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Producto actualizado
 */
router.put('/:id', requireAuth, updateProduct);

/**
 * @openapi
 * /api/productos/{id}/activo:
 *   patch:
 *     tags:
 *       - Productos
 *     summary: Activar o desactivar un producto (baja lógica)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               activo:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estado del producto actualizado
 */
router.patch('/:id/activo', requireAuth, toggleProductActive);

export default router;
