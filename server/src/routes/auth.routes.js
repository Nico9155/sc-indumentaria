import { Router } from 'express';
import { login, refresh, logout, me } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags:
 *       - Autenticación
 *     summary: Iniciar sesión como administrador
 *     description: Valida email y contraseña con bcrypt, emite un Access Token JWT (1h) y un Refresh Token rotativo (7d) almacenado como hash SHA-256 en PostgreSQL.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 description: Nombre de usuario o correo electrónico del administrador
 *                 example: Nicolas
 *               password:
 *                 type: string
 *                 format: password
 *                 example: TuClaveSegura123
 *     responses:
 *       200:
 *         description: Autenticación exitosa
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 1
 *                     nombre:
 *                       type: string
 *                       example: Administrador SC
 *                     email:
 *                       type: string
 *                       example: admin@scindumentaria.com
 *                     rol:
 *                       type: string
 *                       example: ADMIN
 *                 accessToken:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *       401:
 *         description: Credenciales inválidas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/login', login);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     tags:
 *       - Autenticación
 *     summary: Renovar sesión (rotación de Refresh Token)
 *     description: Valida el Refresh Token enviado por cookie HttpOnly o en el body JSON, lo revoca en PostgreSQL y emite un nuevo par de tokens.
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Opcional si ya se envía automáticamente mediante la cookie HttpOnly sc_refresh_token.
 *     responses:
 *       200:
 *         description: Tokens renovados exitosamente
 *       401:
 *         description: Refresh token inválido, expirado o revocado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/refresh', refresh);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     tags:
 *       - Autenticación
 *     summary: Cerrar sesión y revocar Refresh Token
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Sesión cerrada y cookie limpiada
 */
router.post('/logout', logout);

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags:
 *       - Autenticación
 *     summary: Obtener perfil del administrador autenticado
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Perfil del administrador activo
 *       401:
 *         description: No autorizado o token expirado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/me', requireAuth, me);

export default router;
