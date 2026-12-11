import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerJsdoc from 'swagger-jsdoc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const swaggerOptions = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'SC Indumentaria API',
      version: '1.0.0',
      description:
        'API REST para gestión de catálogo público, control de stock por variantes, registro transaccional de ventas, caja financiera y tandas de pedidos a proveedores de **SC Indumentaria**.',
    },
    servers: [
      {
        url: '/',
        description: 'Servidor actual (Local o Vercel Serverless)',
      },
    ],
    tags: [
      { name: 'Sistema', description: 'Estado del servicio y keep-alive de base de datos' },
      { name: 'Autenticación', description: 'Verificación de perfil administrador con Supabase Auth' },
      { name: 'Categorías', description: 'Administración y visibilidad de categorías del catálogo' },
      { name: 'Productos', description: 'Catálogo público en ARS y administración de prendas/variantes' },
      { name: 'Inventario', description: 'Ajustes de stock y auditoría de movimientos' },
      { name: 'Ventas y Caja', description: 'Registro atómico de tickets, anulaciones y resumen financiero' },
      { name: 'Tandas y Pedidos', description: 'Tandas de compra al proveedor y pedidos de clientes' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Ingresá el Access Token (JWT) emitido por Supabase Auth',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'error' },
            message: {
              type: 'string',
              example: 'Descripción clara del error ocurrido.',
            },
          },
        },
      },
    },
  },
  apis: [
    path.join(__dirname, '../app.js').replace(/\\/g, '/'),
    path.join(__dirname, '../routes/*.js').replace(/\\/g, '/'),
  ],
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);

/**
 * Renderiza Swagger UI cargando CSS y JS desde CDN oficial (unpkg / cdnjs).
 * Esto evita errores 404 de archivos estáticos cuando Express corre como
 * Serverless Function en Vercel.
 */
function buildSwaggerHtml() {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SC Indumentaria · API Docs (OpenAPI 3.0)</title>
    <link
      rel="stylesheet"
      href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css"
    />
    <style>
      body { margin: 0; background: #fafafa; }
      .swagger-ui .topbar { background-color: #1e293b; }
      .swagger-ui .topbar .download-url-wrapper { display: none; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js"></script>
    <script>
      window.onload = function () {
        window.ui = SwaggerUIBundle({
          url: '/api-docs.json',
          dom_id: '#swagger-ui',
          deepLinking: true,
          persistAuthorization: true,
          presets: [
            SwaggerUIBundle.presets.apis,
            SwaggerUIStandalonePreset
          ],
          layout: 'StandaloneLayout'
        });
      };
    </script>
  </body>
</html>`;
}

export function setupSwagger(app) {
  app.get('/api-docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  app.get(['/api-docs', '/api-docs/'], (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(buildSwaggerHtml());
  });
}
