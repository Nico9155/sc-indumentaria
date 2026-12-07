# SC Indumentaria — Plataforma Web & Sistema de Gestión (POS / Inventario)

Aplicación web **Full Stack** desarrollada a medida para la operación real en producción de **SC Indumentaria** (indumentaria clásica y de trabajo), diseñada sobre una arquitectura 100% gratuita, desacoplada, transaccional y escalable.

---

## Características Principales

### Tienda Pública (Clientes)
- **Catálogo visual en ARS:** navegación fluida por categorías activas, buscador instantáneo y vista previa por color (`#hex` real + cambio dinámico de fotografía).
- **Modal de producto e información comercial:** guía/tabla de medidas integrada en la galería, precios minoristas y mayoristas dinámicos según cantidad mínima.
- **Conversión directa por WhatsApp:** generación automática del mensaje pre-armado según disponibilidad inmediata (*En stock*) o *Por pedido*.
- **Progressive Web App (PWA):** instalable en dispositivos móviles y escritorio.

### Panel Privado de Administración
- **Autenticación propia segura:** login por usuario o email con hash `bcryptjs` (12 rondas), `Access Token` JWT de corta duración y **rotación transaccional de `Refresh Tokens` (7 días)** almacenados como hash `SHA-256` en PostgreSQL.
- **Catálogo escalable y variantes:** control por color y talle flexible (`S–4XL`, `38–64`, `Talle único`), alta de productos y **baja lógica** (`activo = false`) para preservar la integridad histórica.
- **Gestión de inventario auditable:** ajustes individuales o **por curva rápida** (múltiples colores y talles simultáneos) ejecutados en transacciones SQL libres de *deadlocks* (`SELECT ... FOR UPDATE`), registrando `stock_anterior` y `stock_nuevo` en `movimientos_inventario`.
- **Punto de Venta (POS) y Caja Financiera:**
  - Armado de tickets con tarifas **Minorista**, **Mayorista** o **Personalizada**.
  - Snapshot histórico inmutable de `costo_unitario` y `precio_unitario` en cada ítem vendido para conservar el cálculo real de ganancias ante futuros cambios de costos.
  - **Anulación de ventas** con restitución automática de stock (nunca se eliminan tickets físicamente).
  - Resumen de recaudación por medio de pago (*Efectivo*, *Mercado Pago*, *Transferencia*, *Débito*, *Crédito*), costos acumulados y ganancia neta en zona horaria `America/Argentina/Buenos_Aires`.
- **Pedidos al Proveedor por Tandas:** constructor de curvas para **Stock Propio** o **Encargos de Clientes**, generador de lista para WhatsApp a fábrica e ingreso directo e idempotente de mercadería recibida al inventario.

---

## Stack Tecnológico y Arquitectura

| Capa | Tecnologías |
|---|---|
| **Frontend (`client/`)** | React 19, Vite 6, Tailwind CSS 4, React Router 7, Lucide Icons, Vite PWA |
| **Backend (`server/`)** | Node.js (ES Modules), Express 5, `pg` (node-postgres), `bcryptjs`, `jsonwebtoken` |
| **Documentación API** | OpenAPI 3.0 / Swagger UI (`/api-docs`) optimizada para entornos Serverless |
| **Base de Datos (`database/`)** | PostgreSQL 17 en **Supabase** (3FN, `CHECK` constraints, índices parciales, `RLS` habilitado, conexión IPv4 vía **Session Pooler**) |
| **Infraestructura & CI** | **Vercel** (Frontend + Serverless Functions) y **GitHub Actions** (Keep-Alive cada 48h + Backups semanales con `pg_dump`) |

---

## Estructura del Monorepo

```text
sc-indumentaria/
├── .github/workflows/
│   ├── keep-alive.yml       # Evita la pausa por inactividad (7 días) en Supabase
│   └── db-backup.yml        # Respaldo semanal comprimido (.sql.gz) vía pg_dump
├── database/
│   ├── schema.sql           # Esquema relacional en 3FN, triggers, índices y RLS
│   └── seed.sql             # Datos iniciales idempotentes (categorías, pagos y catálogo)
├── server/                  # API REST Express 5 + Serverless Entrypoint (/api/index.js)
└── client/                  # SPA / PWA React + Vite + Tailwind CSS
```

---

## Ejecución en Desarrollo Local

1. **Base de datos:** ejecutar `database/schema.sql` y luego `database/seed.sql` en Supabase SQL Editor o pgAdmin.
2. **Backend (`server/`):**
   ```bash
   cd server
   cp .env.example .env       # Completar DATABASE_URL, JWT_SECRET y JWT_REFRESH_SECRET
   npm install
   node scripts/create-admin.js 'Admin' 'admin@ejemplo.com' 'ClaveSegura123!'
   npm run dev                # API en http://localhost:3000 | Docs en /api-docs
   ```
3. **Frontend (`client/`):**
   ```bash
   cd client
   cp .env.example .env       # VITE_API_URL=http://localhost:3000
   npm install
   npm run dev                # Tienda en http://localhost:5173
   ```
