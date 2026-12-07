import { Router } from 'express';
import {
  getPaymentMethods,
  getSales,
  getSummary,
  createSale,
  voidSale,
} from '../controllers/ventas.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/ventas/medios-pago:
 *   get:
 *     tags:
 *       - Ventas y Caja
 *     summary: Listar medios de pago activos
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de medios de pago disponibles
 */
router.get('/medios-pago', requireAuth, getPaymentMethods);

/**
 * @openapi
 * /api/ventas/resumen:
 *   get:
 *     tags:
 *       - Ventas y Caja
 *     summary: Obtener resumen financiero ("stock de dinero") y desglose por medio de pago
 *     description: Calcula recaudación, costos históricos, ganancia neta, margen y corte del día en zona horaria America/Argentina/Buenos_Aires sobre ventas COMPLETADAS.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Resumen financiero calculado
 */
router.get('/resumen', requireAuth, getSummary);

/**
 * @openapi
 * /api/ventas:
 *   get:
 *     tags:
 *       - Ventas y Caja
 *     summary: Listar historial de tickets de venta con sus ítems
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 200
 *     responses:
 *       200:
 *         description: Lista de ventas registradas
 */
router.get('/', requireAuth, getSales);

/**
 * @openapi
 * /api/ventas:
 *   post:
 *     tags:
 *       - Ventas y Caja
 *     summary: Registrar una nueva venta y descontar stock automáticamente
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - items
 *             properties:
 *               medio_pago_id:
 *                 type: integer
 *                 example: 1
 *               medio_pago:
 *                 type: string
 *                 example: Efectivo
 *               cliente_nota:
 *                 type: string
 *                 example: Venta mostrador
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - variante_id
 *                     - cantidad
 *                     - tipo_precio
 *                   properties:
 *                     variante_id:
 *                       type: integer
 *                       example: 1
 *                     cantidad:
 *                       type: integer
 *                       example: 2
 *                     tipo_precio:
 *                       type: string
 *                       enum: [MINORISTA, MAYORISTA, CUSTOM, Normal, Mayorista, Personalizado]
 *                       example: MINORISTA
 *                     precio_unitario:
 *                       type: number
 *                       description: Obligatorio solo cuando tipo_precio es CUSTOM / Personalizado
 *                       example: 42000
 *     responses:
 *       201:
 *         description: Venta registrada, stock descontado y movimiento auditado
 *       409:
 *         description: Stock insuficiente
 */
router.post('/', requireAuth, createSale);

/**
 * @openapi
 * /api/ventas/{id}/anular:
 *   patch:
 *     tags:
 *       - Ventas y Caja
 *     summary: Anular una venta y restituir automáticamente el stock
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
 *               motivo:
 *                 type: string
 *                 example: Error en el medio de pago seleccionado
 *     responses:
 *       200:
 *         description: Venta anulada y stock devuelto
 */
router.patch('/:id/anular', requireAuth, voidSale);

export default router;
