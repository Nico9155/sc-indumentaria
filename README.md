# SC Indumentaria — Catálogo Web + Sistema de Gestión (Stock / Ventas / Pedidos)

Aplicación web **full stack** hecha a medida para **SC Indumentaria** (indumentaria clásica y de trabajo). Tiene dos caras dentro de una misma SPA:

- **Tienda / catálogo público** (`/`): los clientes navegan los productos por categoría, buscan, ven colores, talles, precios minoristas/mayoristas y la tabla de medidas, y consultan o compran por **WhatsApp** (no hay checkout online).
- **Panel de administración** (`/admin`): acceso privado para gestionar productos y stock, registrar ventas (POS), ver caja e historial, y armar pedidos al proveedor por tandas.

| | |
|---|---|
| **Producción** | https://sc-indumentaria.com.ar |
| **PWA** | Instalable en celular y escritorio (`vite-plugin-pwa`, manifest `SC Indumentaria`, `display: standalone`, service worker con `autoUpdate`) |
| **Repositorio** | Monorepo con `client/` (frontend), `server/` (API), `database/` (SQL) y `.github/workflows/` |

---

## 1. Stack tecnológico

### Frontend (`client/` — `sc-indumentaria-client` v0.1.0)

| Paquete | Versión (`package.json`) | Uso |
|---|---|---|
| `react` / `react-dom` | ^19.1.0 | UI |
| `react-router-dom` | ^7.6.0 | Rutas `/`, `/admin` y fallback a `/` |
| `@supabase/supabase-js` | ^2.120.0 | Lectura directa del catálogo público + Supabase Auth |
| `lucide-react` | ^0.511.0 | Íconos |
| `vite` | ^6.3.5 | Dev server y build |
| `@vitejs/plugin-react` | ^4.5.0 | Plugin React para Vite |
| `tailwindcss` / `@tailwindcss/vite` | ^4.1.7 | Estilos (Tailwind CSS 4) |
| `vite-plugin-pwa` | ^2.0.0 | Manifest + service worker (Workbox) |

Fuente: Inter (Google Fonts), cargada desde `index.html`.

### Backend (`server/` — `sc-indumentaria-server` v1.0.0, ES Modules)

| Paquete | Versión (`package.json`) | Uso |
|---|---|---|
| `express` | ^5.3.0 | API REST |
| `pg` | ^8.23.1 | Pool de conexiones a PostgreSQL (máx. 5, SSL) |
| `@supabase/supabase-js` | ^2.120.0 | Validación del access token (`supabase.auth.getUser`) |
| `cors` | ^2.8.6 | CORS con lista blanca (`CLIENT_URL`) |
| `dotenv` | ^18.0.10 | Carga de `.env` en local |
| `swagger-jsdoc` | ^6.3.0 | Genera la spec OpenAPI 3.0.3 desde comentarios `@openapi` en las rutas |
| `swagger-ui-express` | ^5.0.1 | Declarado como dependencia (ver *Pendientes*) |

### Servicios externos

| Servicio | Rol |
|---|---|
| **Vercel** | Hosting del frontend (SPA estática) y del backend (Express como Serverless Function) |
| **Supabase** | PostgreSQL (conexión por *Session Pooler*), Supabase Auth (login del panel) y PostgREST (lectura pública del catálogo con RLS) |
| **GitHub Actions** | Keep-alive de Supabase y backup semanal cifrado de la base |
| **WhatsApp (`wa.me`)** | Canal de compra/consulta desde el catálogo y envío de listas al proveedor |
| **unpkg CDN** | Assets de Swagger UI (`swagger-ui-dist@5.18.2`) para `/api-docs` |

---

## 2. Arquitectura y cómo está todo conectado

```mermaid
flowchart LR
  U["Cliente / Admin (navegador o PWA)"] --> FE["Frontend React + Vite<br/>sc-indumentaria.com.ar (Vercel)"]
  FE -- "Catálogo público (anon key)<br/>catalogo_publico, categorias,<br/>producto_variantes, producto_imagenes" --> SB["Supabase PostgREST + RLS"]
  FE -- "Login email/contraseña" --> AUTH["Supabase Auth"]
  FE -- "Bearer access_token<br/>/api/me y rutas privadas" --> API["API Express 5<br/>(Vercel Serverless /api/index.js)"]
  API -- "auth.getUser(token)" --> AUTH
  API -- "pg Pool (Session Pooler)" --> DB[("PostgreSQL en Supabase")]
  SB --> DB
  GH["GitHub Actions"] -- "Keep-alive: GET API_PING_URL<br/>o SELECT NOW()" --> API
  GH -- "pg_dump semanal cifrado" --> DB
```

### 2.1 Catálogo público vs. panel `/admin`

**Catálogo público (`/`)**
- Al iniciar la app, `StoreContext` llama a `fetchPublicCatalogFromSupabase()` (`client/src/services/catalogService.js`), que **lee directo de Supabase con la anon key, sin pasar por Express**.
- Ejecuta 4 consultas en paralelo: la vista `catalogo_publico` (productos activos **sin `precio_costo`**), `categorias` activas, `producto_variantes` activas y `producto_imagenes`, y arma en memoria el árbol producto → variantes → imágenes por color.
- El acceso está limitado por **RLS**: solo hay políticas `SELECT` públicas para `categorias` (activas), `producto_variantes` (activas) y `producto_imagenes`; la vista tiene `GRANT SELECT` a `anon` y `authenticated`. El resto de las tablas no tiene políticas públicas.
- En `CatalogPage` se muestran solo las categorías con al menos un producto activo, hay buscador, filtro por categoría y link a Instagram. `ProductDetailModal` muestra galería por color, talles con stock, tabla de medidas y precio mayorista según cantidad mínima, y arma el mensaje de WhatsApp como **“en stock”** o **“por pedido”** (`getWhatsAppUrl` en `client/src/utils/format.js`).

**Panel `/admin`**
- `AdminPage` llama a `ensureAdminSession()` **solo al entrar a `/admin`**. Si no hay sesión válida muestra `AdminLogin`.
- Con sesión válida, `refreshAdminData()` carga en paralelo desde Express (todas con `Authorization: Bearer <token>`):
  `GET /api/productos/admin`, `GET /api/ventas/medios-pago`, `GET /api/ventas`, `GET /api/inventario/movimientos` y `GET /api/pedidos`.
- Pestañas del panel:
  | Pestaña | Componente | Qué hace |
  |---|---|---|
  | Productos y Stock | `ProductsStockTab.jsx` | Alta de productos con variantes color/talle e imágenes, activar/desactivar (baja lógica), ajustes de stock individuales o por curva con confirmación en lote |
  | Pedidos al Proveedor | `SupplierOrdersTab.jsx` | Tandas de compra con pedidos por cliente o “Stock Propio”, lista agrupada para copiar a WhatsApp, marcar entregas e ingresar al stock lo recibido |
  | Registrar Venta | `RegisterSaleTab.jsx` | Ticket POS con precio minorista, mayorista o personalizado y medio de pago |
  | Caja e Historial | `CashHistoryTab.jsx` | Historial de ventas con filtro por medio de pago, anulación de ventas y movimientos de stock (ajuste manual / venta / anulación) |
- Después de cada operación (venta, anulación, ajuste, ingreso de tanda) el contexto vuelve a pedir productos, ventas y movimientos para mantener el estado sincronizado. El botón **Actualizar** fuerza una recarga completa.

### 2.2 Flujo de autenticación

1. El admin ingresa **email y contraseña** en `AdminLogin` → `supabase.auth.signInWithPassword()` (Supabase Auth en el navegador).
2. El frontend obtiene el `access_token` de la sesión (`supabase.auth.getSession()`) y llama a **`GET /api/me`** con `Authorization: Bearer <token>` (`client/src/services/api.js`).
3. En el backend, `requireAuth` (`server/src/middlewares/auth.middleware.js`):
   - valida el token con `supabase.auth.getUser(token)` → si falla responde **401**;
   - busca en la tabla **`usuarios`** una fila con `auth_user_id = <id de Supabase>` y `activo = TRUE` → si no existe responde **403**;
   - deja `req.user = { id, nombre, email, rol }` disponible para los servicios (por ejemplo, para registrar quién hizo una venta o un movimiento).
4. Si `/api/me` devuelve el perfil, se carga el panel. Si responde 401/403, el frontend ejecuta `signOut()` y vuelve al login.
5. Cualquier request privado que devuelva **401** dispara el evento `sc:auth-expired`, que limpia el estado admin, cierra la sesión de Supabase y recarga el catálogo público.
6. Al iniciar, se limpian claves viejas de `localStorage` del prototipo y de la autenticación JWT anterior (`clearLegacyDemoStorage`).

> [!NOTE]
> Los administradores **no se registran desde la app**: hay que crear el usuario en Supabase Auth y luego insertar su fila en `usuarios` con el `auth_user_id` correspondiente (roles permitidos: `ADMIN`, `SUPERADMIN`).

### 2.3 CORS y dominios

- `CLIENT_URL` acepta **una o varias URLs separadas por coma** (se normalizan quitando la `/` final). Por defecto: `http://localhost:5173`.
- Además se permiten automáticamente las URLs de preview/deploy de Vercel que cumplan el patrón
  `https://sc-indumentaria(-xxx)-proyecto-indumentaria.vercel.app`.
- Las peticiones **sin header `Origin`** (navegador abriendo `/api-docs`, `curl`, GitHub Actions) están permitidas.
- Orígenes no permitidos no reciben los headers CORS (el navegador bloquea la respuesta).
- Frontend: `client/vercel.json` reescribe todas las rutas a `/index.html` (necesario para que `/admin` funcione al recargar). El service worker excluye `/api` del fallback de navegación.
- Backend: `server/vercel.json` reescribe todo a `/api/index.js`, que exporta la app Express.
- El dominio canónico declarado en `index.html` (canonical y Open Graph) es `https://sc-indumentaria.com.ar/`. Las redirecciones de dominio (por ejemplo `www` → dominio principal) **no están definidas en el repositorio**; si existen, se configuran desde el panel de Domains de Vercel.

### 2.4 Automatizaciones (GitHub Actions)

| Workflow | Archivo | Programación | Qué hace |
|---|---|---|---|
| **Supabase Keep-Alive** | `.github/workflows/keep-alive.yml` | `0 9 */2 * *` (cada 2 días, 06:00 AR) + manual | Hace `curl` a `API_PING_URL` (pensado para `GET /api/ping`, que ejecuta `SELECT NOW()`); si no está configurado, ejecuta `SELECT NOW()` directo con `psql` sobre `DATABASE_URL`. Evita la pausa por inactividad del plan gratuito de Supabase. |
| **Backup Semanal PostgreSQL** | `.github/workflows/db-backup.yml` | `0 6 * * 0` (domingos 03:00 AR) + manual | `pg_dump` (cliente PostgreSQL 17) del schema `public`, comprimido con gzip y **cifrado AES-256 con GPG** usando `BACKUP_PASSPHRASE`. Se guarda como Artifact de GitHub por **90 días**. Para descifrar: `gpg --decrypt archivo.sql.gz.gpg > archivo.sql.gz`. |

---

## 3. Estructura del proyecto

```text
sc-indumentaria/
├── .github/workflows/
│   ├── keep-alive.yml            # Ping cada 2 días para que Supabase no se pause
│   └── db-backup.yml             # Backup semanal pg_dump cifrado (Artifact 90 días)
├── database/
│   ├── schema.sql                # Tablas, constraints, índices, triggers updated_at, vista catalogo_publico y RLS
│   └── seed.sql                  # Datos iniciales idempotentes: 8 categorías, 5 medios de pago, 7 productos, imágenes y variantes
├── server/                       # API REST (Express 5)
│   ├── api/index.js              # Entrypoint Serverless para Vercel (exporta la app)
│   ├── vercel.json               # Rewrite de todas las rutas a /api/index.js
│   └── src/
│       ├── app.js                # CORS, JSON, Swagger, /, /api/ping, /api/me y montaje de rutas
│       ├── server.js             # Arranque local (app.listen en PORT)
│       ├── config/
│       │   ├── env.js            # Lectura y validación de variables de entorno
│       │   ├── db.js             # Pool de pg (SSL, máx. 5 conexiones)
│       │   ├── supabase.js       # Cliente Supabase (sin persistir sesión) para validar tokens
│       │   └── swagger.js        # Spec OpenAPI + HTML de Swagger UI en /api-docs y /api-docs.json
│       ├── middlewares/
│       │   ├── auth.middleware.js   # requireAuth (Supabase Auth + tabla usuarios) y requireRole
│       │   └── error.middleware.js  # AppError, 404 y traducción de errores de PostgreSQL a HTTP
│       ├── routes/               # Definición de endpoints + documentación @openapi
│       ├── controllers/          # Capa HTTP: lee req y arma la respuesta { status: 'ok', ... }
│       └── services/             # Lógica de negocio y SQL transaccional (productos, inventario, ventas, pedidos)
└── client/                       # SPA / PWA (React 19 + Vite 6 + Tailwind 4)
    ├── index.html                # Metadatos SEO/Open Graph, canonical y fuentes
    ├── vite.config.js            # Plugins React, Tailwind y PWA (manifest + Workbox)
    ├── vercel.json               # Rewrite SPA a /index.html
    ├── public/                   # Íconos PWA, logo y fotos de productos/tablas de medidas (/productos/*)
    └── src/
        ├── App.jsx               # Rutas: / (catálogo), /admin (panel), * → /
        ├── context/StoreContext.jsx  # Estado global: catálogo, sesión admin y todas las acciones del panel
        ├── lib/supabase.js       # Cliente Supabase del navegador
        ├── services/
        │   ├── api.js            # Cliente HTTP hacia Express con Bearer token automático
        │   ├── catalogService.js # Lectura del catálogo público directo desde Supabase
        │   └── tandasService.js  # Agrupación de ítems de tandas y texto para WhatsApp al proveedor
        ├── pages/                # CatalogPage.jsx y AdminPage.jsx
        ├── components/store/     # ProductCard y ProductDetailModal
        ├── components/admin/     # AdminLogin y las 4 pestañas del panel
        └── utils/                # Formato ARS/fechas, link de WhatsApp y helpers de producto
```

---

## 4. Base de datos y API

### 4.1 Tablas principales (`database/schema.sql`)

| Tabla / vista | Para qué se usa |
|---|---|
| `usuarios` | Perfiles administradores vinculados a Supabase Auth (`auth_user_id`), con `rol` (`ADMIN`/`SUPERADMIN`) y `activo` |
| `categorias` | Categorías del catálogo (`nombre`, `slug`, `activa`) |
| `productos` | Producto base: código, slug, descripción, destacados, nota de precio, `min_mayorista`, `tabla_medidas_url`, `precio_costo`, `precio_minorista`, `precio_mayorista` (opcional, ≤ minorista) y `activo` (baja lógica) |
| `producto_variantes` | Stock por **color + talle** (talle libre: `S`, `XL`, `42`, `Único`…), SKU opcional, `stock ≥ 0` |
| `producto_imagenes` | Imágenes por producto y opcionalmente por color con `color_hex`; máximo una principal |
| `medios_pago` | Medios de pago de la caja |
| `ventas` | Cabecera del ticket: usuario, medio de pago, cliente, total, `estado` (`COMPLETADA`/`ANULADA`) |
| `venta_items` | Ítems con snapshot de `costo_unitario` y `precio_unitario`, `tipo_precio` (`MINORISTA`/`MAYORISTA`/`CUSTOM`) |
| `movimientos_inventario` | Auditoría de stock (`ENTRADA`, `SALIDA`, `AJUSTE_POSITIVO`, `AJUSTE_NEGATIVO`) con `stock_anterior` / `stock_nuevo` coherentes |
| `tandas` | Tandas de compra al proveedor (`ABIERTA`, `PEDIDA`, `RECIBIDA`, `CERRADA` = archivada) |
| `tanda_pedidos` | Ítems pedidos por cliente dentro de una tanda (variante, cantidad, seña, precio pactado, `PENDIENTE`/`ENTREGADO`/`CANCELADO`); el cliente `STOCK PROPIO` representa reposición propia |
| `catalogo_publico` (vista) | Productos activos **sin `precio_costo`**, legible por `anon` |

Detalles relevantes: RLS habilitado en todas las tablas, triggers `set_updated_at`, índices únicos case-insensitive (email, código, SKU, color+talle por producto) e índices parciales para consultas frecuentes. Express se conecta con el rol dueño de las tablas por Session Pooler, por lo que no queda sujeto a RLS. Las ventas no se borran: se anulan.

### 4.2 Endpoints del backend

Documentación interactiva: **`/api-docs`** (Swagger UI) y **`/api-docs.json`** (spec OpenAPI). 🔒 = requiere `Authorization: Bearer <access_token de Supabase>` y usuario activo en `usuarios`.

**Sistema y autenticación**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/` | Estado de la API (`name`, `status`, `docs`) |
| GET | `/api/ping` | Healthcheck + `SELECT NOW()` (usado por el keep-alive) |
| GET | `/api/me` 🔒 | Devuelve el perfil del administrador autenticado |

**Productos**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/productos` | Catálogo público (categorías y productos activos, sin costos) |
| GET | `/api/productos/admin` 🔒 | Catálogo completo para el panel (incluye costos e inactivos) |
| POST | `/api/productos` 🔒 | Crea un producto con variantes e imágenes por color |
| PUT | `/api/productos/:id` 🔒 | Actualiza datos y precios de un producto |
| PATCH | `/api/productos/:id/activo` 🔒 | Activa / desactiva un producto (baja lógica) |

**Inventario**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/inventario/movimientos` 🔒 | Historial de movimientos de stock (`?limit=`) |
| POST | `/api/inventario/ajustes` 🔒 | Ajustes o entradas de stock en lote, en una transacción atómica (`changes`, `motivo`, `esEntrada`) |

**Ventas y caja**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/ventas/medios-pago` 🔒 | Medios de pago activos |
| GET | `/api/ventas/resumen` 🔒 | Resumen financiero: recaudación, costos, ganancia, margen y corte del día (zona `America/Argentina/Buenos_Aires`) sobre ventas completadas |
| GET | `/api/ventas` 🔒 | Historial de tickets con sus ítems (`?limit=`) |
| POST | `/api/ventas` 🔒 | Registra una venta y descuenta stock |
| PATCH | `/api/ventas/:id/anular` 🔒 | Anula una venta y restituye el stock |

**Tandas y pedidos al proveedor**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/pedidos` 🔒 | Lista las tandas con pedidos agrupados por cliente |
| POST | `/api/pedidos` 🔒 | Crea una tanda abierta |
| PATCH | `/api/pedidos/:id` 🔒 | Renombra, cambia estado o archiva (`CERRADA`) una tanda |
| DELETE | `/api/pedidos/:id` 🔒 | Elimina una tanda vacía |
| POST | `/api/pedidos/:id/clientes` 🔒 | Agrega o acumula prendas al pedido de un cliente |
| PATCH | `/api/pedidos/:id/clientes/entrega` 🔒 | Marca el pedido de un cliente como Entregado / Pendiente |
| DELETE | `/api/pedidos/:id/clientes` 🔒 | Elimina el pedido completo de un cliente (tanda abierta) |
| DELETE | `/api/pedidos/:id/items/:itemId` 🔒 | Quita una prenda puntual (tanda abierta) |
| POST | `/api/pedidos/:id/impactar-stock` 🔒 | Suma al inventario lo de “Stock Propio” de una tanda recibida (atómico e idempotente) |

Las operaciones que tocan stock bloquean las variantes con `SELECT ... FOR UPDATE` en orden de ID dentro de transacciones. Los errores de PostgreSQL (unique, check, foreign key, tipo inválido) se traducen a respuestas HTTP con mensajes en español (`error.middleware.js`).

---

## 5. Variables de entorno

> [!CAUTION]
> Los archivos `.env` están en `.gitignore`. Nunca subas valores reales al repositorio; usá los `.env.example` como plantilla y cargá los valores en Vercel / GitHub Secrets.

### Frontend (`client/.env`)

| Variable | Para qué sirve |
|---|---|
| `VITE_API_URL` | URL base del backend Express (default en código: `http://localhost:3000`) |
| `VITE_SUPABASE_URL` | URL del proyecto Supabase (catálogo público y Auth) |
| `VITE_SUPABASE_ANON_KEY` | Clave pública *anon* de Supabase |

### Backend (`server/.env`)

| Variable | Obligatoria | Para qué sirve |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL (Supabase Session Pooler, IPv4) |
| `SUPABASE_URL` | Sí | URL del proyecto Supabase para validar tokens |
| `SUPABASE_ANON_KEY` | Sí | Clave *anon* usada por el cliente Supabase del servidor |
| `CLIENT_URL` | No | Orígenes permitidos por CORS, separados por coma (default `http://localhost:5173`) |
| `PORT` | No | Puerto del servidor local (default `3000`) |
| `NODE_ENV` | No | Entorno de ejecución (default `development`) |

Si falta alguna variable obligatoria, el servidor no arranca y muestra cuáles faltan.

### GitHub Actions (Settings → Secrets and variables → Actions)

| Secret | Usado por | Para qué sirve |
|---|---|---|
| `API_PING_URL` | Keep-Alive | URL pública a pinguear (por ejemplo, el endpoint `/api/ping` de la API) |
| `DATABASE_URL` | Keep-Alive (alternativa) y Backup | Conexión directa a PostgreSQL |
| `BACKUP_PASSPHRASE` | Backup | Clave para cifrar el backup con AES-256 |

---

## 6. Desarrollo local y deploy

### Requisitos
- Node.js y npm (el backend usa `node --watch`, disponible en Node 18.11+).
- Un proyecto en Supabase.

### 6.1 Base de datos
1. En el SQL Editor de Supabase ejecutar `database/schema.sql` y luego `database/seed.sql` (ambos son idempotentes).
2. Crear el usuario administrador en **Supabase Auth** (email + contraseña).
3. Insertar su perfil en `usuarios` vinculando el UUID de Auth:
   ```sql
   INSERT INTO usuarios (auth_user_id, nombre, email, rol)
   VALUES ('<uuid-del-usuario-en-auth>', 'Nombre', 'email@ejemplo.com', 'ADMIN');
   ```

### 6.2 Backend
```bash
cd server
cp .env.example .env      # completar DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY y CLIENT_URL
npm install
npm run dev               # node --watch src/server.js → http://localhost:3000 (docs en /api-docs)
# npm start               # node src/server.js (sin watch)
```

### 6.3 Frontend
```bash
cd client
cp .env.example .env      # completar VITE_API_URL, VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm install
npm run dev               # http://localhost:5173
npm run build             # build de producción en client/dist
npm run preview           # sirve el build localmente
```

### 6.4 Deploy en Vercel
El monorepo se despliega como **dos proyectos de Vercel** desde el mismo repositorio:

| Proyecto | Root Directory | Cómo funciona |
|---|---|---|
| Frontend | `client/` | Build de Vite (`npm run build`, salida `dist`). `vercel.json` reescribe todo a `index.html`. Dominio: `sc-indumentaria.com.ar`. Variables: `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. |
| Backend | `server/` | `api/index.js` exporta la app Express como Serverless Function; `vercel.json` reescribe todas las rutas hacia ella. Variables: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `CLIENT_URL` (incluyendo el dominio de producción). |

Los deploys se generan desde Git (push a la rama conectada en Vercel). Las URLs de preview que cumplen el patrón de la sección 2.3 quedan habilitadas en CORS automáticamente. Después de desplegar la API, configurar `API_PING_URL` en GitHub para el keep-alive.

---

## 7. Estado actual

### Funcionando
- Catálogo público en producción en `sc-indumentaria.com.ar`, leído directo desde Supabase con RLS y sin exponer costos.
- Compra / consulta por WhatsApp con mensaje prearmado (en stock o por pedido) y tabla de medidas por producto.
- PWA instalable con actualización automática.
- Login del panel con Supabase Auth + validación de administrador en la tabla `usuarios` vía `GET /api/me`.
- Gestión de productos y variantes, baja lógica, ajustes de stock en lote con auditoría.
- POS con precios minorista / mayorista / personalizado, anulación con restitución de stock e historial de caja.
- Tandas de pedidos al proveedor, lista para WhatsApp e ingreso idempotente de stock propio.
- API documentada en Swagger (`/api-docs`).
- Keep-alive de Supabase cada 2 días y backup semanal cifrado en GitHub Actions.

### Pendientes / mejoras detectadas en el código
- **Edición de productos desde el panel:** el backend expone `PUT /api/productos/:id`, pero el frontend todavía no lo utiliza (solo hay alta y activar/desactivar).
- **Imágenes:** no hay subida de archivos; al crear un producto se elige una foto de la lista estática de `client/public/productos`. El esquema ya tiene `public_id` y contempla URLs externas/Cloudinary.
- **Roles:** existe el middleware `requireRole` (por ejemplo para `SUPERADMIN`) pero ninguna ruta lo usa todavía.
- **Alta de administradores:** se hace manualmente en Supabase (no hay pantalla ni script en el repo).
- **`GET /api/productos`** (catálogo público vía Express) sigue disponible, pero el frontend ya no lo consume.
- **`swagger-ui-express`** figura como dependencia pero no se importa: Swagger UI se sirve con HTML propio y assets desde unpkg.
- **Resumen financiero:** `GET /api/ventas/resumen` existe en la API, pero el frontend no lo llama (la caja se calcula a partir del historial de ventas).
- **Configuración fija en código:** el número de WhatsApp (`client/src/utils/format.js`) y el link de Instagram (`CatalogPage.jsx`) están hardcodeados.
- No hay scripts de tests ni de lint en los `package.json`.
