import { Router } from 'express';
import {
  createCategoria,
  updateCategoria,
  toggleCategoriaActiva,
} from '../controllers/categorias.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/categorias:
 *   post:
 *     tags:
 *       - Categorías
 *     summary: Crear una nueva categoría del catálogo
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
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Camperas de Abrigo
 *               activa:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Categoría creada con éxito
 */
router.post('/', requireAuth, createCategoria);

/**
 * @openapi
 * /api/categorias/{id}:
 *   put:
 *     tags:
 *       - Categorías
 *     summary: Editar nombre o visibilidad de una categoría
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
 *             properties:
 *               nombre:
 *                 type: string
 *               activa:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Categoría actualizada
 */
router.put('/:id', requireAuth, updateCategoria);

/**
 * @openapi
 * /api/categorias/{id}/activa:
 *   patch:
 *     tags:
 *       - Categorías
 *     summary: Ocultar o mostrar una categoría en la tienda pública (sin eliminar)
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
 *               activa:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Visibilidad de la categoría actualizada
 */
router.patch('/:id/activa', requireAuth, toggleCategoriaActiva);

export default router;
