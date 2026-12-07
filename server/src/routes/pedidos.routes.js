import { Router } from 'express';
import {
  getAllTandas,
  postCreateTanda,
  patchUpdateTanda,
  deleteTandaById,
  postClientItems,
  patchClientDelivery,
  deleteClientItem,
  deleteClientOrder,
  postImpactOwnStock,
} from '../controllers/pedidos.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/pedidos:
 *   get:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Listar todas las tandas de compra con sus pedidos agrupados por cliente
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de tandas y pedidos
 */
router.get('/', requireAuth, getAllTandas);

/**
 * @openapi
 * /api/pedidos:
 *   post:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Crear una nueva tanda abierta
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Tanda #1 - Fábrica Invierno
 *               proveedor:
 *                 type: string
 *     responses:
 *       201:
 *         description: Tanda creada
 */
router.post('/', requireAuth, postCreateTanda);

/**
 * @openapi
 * /api/pedidos/{id}:
 *   patch:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Renombrar tanda, cambiar su estado o archivarla (CERRADA)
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
 *               estado:
 *                 type: string
 *                 example: Pedida al proveedor
 *               archivada:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Tanda actualizada
 */
router.patch('/:id', requireAuth, patchUpdateTanda);

/**
 * @openapi
 * /api/pedidos/{id}:
 *   delete:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Eliminar una tanda vacía (sin pedidos asociados)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Tanda eliminada
 *       409:
 *         description: La tanda contiene pedidos y no puede borrarse
 */
router.delete('/:id', requireAuth, deleteTandaById);

/**
 * @openapi
 * /api/pedidos/{id}/clientes:
 *   post:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Agregar o acumular prendas al pedido de un cliente en la tanda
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
 *             required:
 *               - cliente
 *               - items
 *             properties:
 *               cliente:
 *                 type: string
 *                 example: Juan Pérez
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     varianteId:
 *                       type: integer
 *                     cantidad:
 *                       type: integer
 *                       example: 2
 *     responses:
 *       201:
 *         description: Pedido guardado en la tanda
 */
router.post('/:id/clientes', requireAuth, postClientItems);

/**
 * @openapi
 * /api/pedidos/{id}/clientes/entrega:
 *   patch:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Marcar pedido de cliente como Entregado o Pendiente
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
 *             required:
 *               - cliente
 *             properties:
 *               cliente:
 *                 type: string
 *               entregado:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estado de entrega actualizado
 */
router.patch('/:id/clientes/entrega', requireAuth, patchClientDelivery);

/**
 * @openapi
 * /api/pedidos/{id}/clientes:
 *   delete:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Eliminar el pedido completo de un cliente en una tanda abierta
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: cliente
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Pedido del cliente eliminado de la tanda
 */
router.delete('/:id/clientes', requireAuth, deleteClientOrder);

/**
 * @openapi
 * /api/pedidos/{id}/items/{itemId}:
 *   delete:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Quitar una prenda específica de una tanda abierta
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Ítem eliminado de la tanda
 */
router.delete('/:id/items/:itemId', requireAuth, deleteClientItem);

/**
 * @openapi
 * /api/pedidos/{id}/impactar-stock:
 *   post:
 *     tags:
 *       - Tandas y Pedidos
 *     summary: Sumar mercadería recibida de Stock Propio al inventario real
 *     description: Operación atómica e idempotente (no permite duplicarse). Suma todas las unidades de STOCK PROPIO de una tanda RECIBIDA al stock real y audita los movimientos ENTRADA.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Stock impactado y movimientos registrados
 *       409:
 *         description: La tanda aún no está Recibida o ya fue ingresada al stock anteriormente
 */
router.post('/:id/impactar-stock', requireAuth, postImpactOwnStock);

export default router;
