import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { setupSwagger } from './config/swagger.js';
import { requireAuth } from './middlewares/auth.middleware.js';
import productosRoutes from './routes/productos.routes.js';
import categoriasRoutes from './routes/categorias.routes.js';
import inventarioRoutes from './routes/inventario.routes.js';
import ventasRoutes from './routes/ventas.routes.js';
import pedidosRoutes from './routes/pedidos.routes.js';
import { notFoundHandler, errorHandler } from './middlewares/error.middleware.js';

const app = express();

const allowedOrigins = String(env.CLIENT_URL || '')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// También permitir las URLs de preview/deploy propias del equipo en Vercel
const VERCEL_TEAM_PREVIEW_REGEX =
  /^https:\/\/sc-indumentaria(?:-[a-z0-9-]+)?-proyecto-indumentaria\.vercel\.app$/i;

app.use(
  cors({
    origin(origin, callback) {
      // Permitir peticiones sin Origin (ej. navegador abriendo /api-docs, curl o GitHub Actions)
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (
        allowedOrigins.includes(cleanOrigin) ||
        VERCEL_TEAM_PREVIEW_REGEX.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json());

// Documentación interactiva OpenAPI 3.0 (/api-docs y /api-docs.json)
setupSwagger(app);

app.get('/', (_req, res) => {
  res.json({
    name: 'SC Indumentaria API',
    status: 'online',
    docs: '/api-docs',
  });
});

/**
 * @openapi
 * /api/ping:
 *   get:
 *     tags:
 *       - Sistema
 *     summary: Healthcheck del servidor y keep-alive de PostgreSQL (Supabase)
 *     description: Ejecuta una consulta mínima (SELECT NOW()) para verificar la conexión activa con Supabase y evitar la pausa por inactividad del plan gratuito.
 *     responses:
 *       200:
 *         description: Conexión exitosa con PostgreSQL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 dbTime:
 *                   type: string
 *                   format: date-time
 *                   example: "2026-12-07T04:00:00.000Z"
 *       500:
 *         description: Error de conexión con la base de datos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
app.get('/api/ping', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'ok',
      dbTime: result.rows[0].now,
    });
  } catch (error) {
    console.error('Error en GET /api/ping:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error al conectar con la base de datos',
    });
  }
});

/**
 * @openapi
 * /api/me:
 *   get:
 *     tags:
 *       - Autenticación
 *     summary: Verificar sesión Supabase Auth y obtener perfil administrador
 *     description: Valida el Bearer token con Supabase Auth y devuelve el perfil activo de la tabla public.usuarios.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Perfil del administrador activo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 1
 *                     nombre:
 *                       type: string
 *                       example: Administrador
 *                     email:
 *                       type: string
 *                       example: admin@scindumentaria.com
 *                     rol:
 *                       type: string
 *                       example: ADMIN
 *       401:
 *         description: Token ausente, inválido o expirado
 *       403:
 *         description: Usuario autenticado sin permisos de administrador activo
 */
app.get('/api/me', requireAuth, (req, res) => {
  res.json({
    user: req.user,
  });
});

// Rutas de negocio de la API
app.use('/api/productos', productosRoutes);
app.use('/api/categorias', categoriasRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/pedidos', pedidosRoutes);

// Manejo de rutas inexistentes y errores globales
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
