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
 *     summary: Crear una nueva prenda con matriz automática de colores × talles en stock (0)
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
 *               destacados:
 *                 type: array
 *                 items:
 *                   type: string
 *               nota_precio:
 *                 type: string
 *                 nullable: true
 *               tabla_medidas_url:
 *                 type: string
 *                 nullable: true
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
 *               activo:
 *                 type: boolean
 *                 example: true
 *               colores:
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
 *                     imagen_url:
 *                       type: string
 *                       example: /productos/remera-algodon-negro.jpg
 *                     es_principal:
 *                       type: boolean
 *               talles:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["S", "M", "L", "XL"]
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
 *     summary: Actualizar datos, tags, precios, colores y talles (sincronizando stock faltante en 0)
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
