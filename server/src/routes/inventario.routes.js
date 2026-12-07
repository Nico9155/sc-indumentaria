import { Router } from 'express';
import {
  getMovements,
  createBatchAdjustments,
} from '../controllers/inventario.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/inventario/movimientos:
 *   get:
 *     tags:
 *       - Inventario
 *     summary: Consultar historial auditable de movimientos de stock
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 250
 *     responses:
 *       200:
 *         description: Lista de movimientos de inventario
 */
router.get('/movimientos', requireAuth, getMovements);

/**
 * @openapi
 * /api/inventario/ajustes:
 *   post:
 *     tags:
 *       - Inventario
 *     summary: Confirmar ajustes o entradas de stock en lote (transacción atómica)
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - changes
 *             properties:
 *               motivo:
 *                 type: string
 *                 example: Ingreso de mercadería de fábrica
 *               esEntrada:
 *                 type: boolean
 *                 default: false
 *               changes:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - varianteId
 *                     - newStock
 *                   properties:
 *                     varianteId:
 *                       type: integer
 *                       example: 1
 *                     newStock:
 *                       type: integer
 *                       example: 10
 *     responses:
 *       200:
 *         description: Ajustes aplicados y movimientos registrados
 */
router.post('/ajustes', requireAuth, createBatchAdjustments);

export default router;
