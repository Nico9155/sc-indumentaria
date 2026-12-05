// Estructura alineada al futuro esquema relacional en PostgreSQL (Supabase):
// categorias, productos (con baja lógica `activo`), variantes (color/talle/stock/precios), ventas y detalle_ventas.

export const INITIAL_CATEGORIAS = [
  { id: 1, nombre: 'Remeras', slug: 'remeras' },
  { id: 2, nombre: 'Bermudas', slug: 'bermudas' },
  { id: 3, nombre: 'Pantalones', slug: 'pantalones' },
];

function buildVariants(productoId, codigo, colors, talles, pricing, stockSeed) {
  const variantes = [];
  let seq = 1;
  colors.forEach((c, cIdx) => {
    talles.forEach((talle, tIdx) => {
      const stock = stockSeed[(cIdx * talles.length + tIdx) % stockSeed.length];
      variantes.push({
        id: productoId * 100 + seq++,
        producto_id: productoId,
        sku: `${codigo}-${c.code}-${talle}`,
        color: c.nombre,
        color_hex: c.hex,
        talle,
        imagen_url: c.imagen_url,
        stock,
        costo: pricing.costo,
        precio_normal: pricing.precio_normal,
        precio_mayorista: pricing.precio_mayorista,
      });
    });
  });
  return variantes;
}

export const INITIAL_PRODUCTOS = [
  {
    id: 1,
    codigo: 'REM01',
    nombre: 'Remera Clásica',
    categoria_id: 1,
    descripcion:
      'Remera de jersey 24/1 100% algodón peinado. Cuello redondo reforzado con tapacostura, ideal para uso diario o uniforme laboral.',
    min_mayorista: 6,
    activo: true,
    created_at: '2026-11-10T10:00:00.000Z',
    variantes: buildVariants(
      1,
      'REM01',
      [
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/img/rem01-negro.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/img/rem01-rojo.jpg' },
        { nombre: 'Azul Marino', code: 'AZM', hex: '#1E293B', imagen_url: '/img/rem01-azul-marino.jpg' },
      ],
      ['S', 'M', 'L', 'XL', 'XXL'],
      { costo: 8500, precio_normal: 18900, precio_mayorista: 14500 },
      [12, 18, 15, 10, 6, 8, 14, 11, 7, 4, 10, 16, 12, 9, 5]
    ),
  },
  {
    id: 2,
    codigo: 'CHO01',
    nombre: 'Chomba Clásica',
    categoria_id: 1,
    descripcion:
      'Chomba de piqué de algodón de alto gramaje con cuello tejido y cartera de dos botones. Corte clásico, prolijo y resistente a lavados frecuentes.',
    min_mayorista: 6,
    activo: true,
    created_at: '2026-11-12T11:30:00.000Z',
    variantes: buildVariants(
      2,
      'CHO01',
      [
        { nombre: 'Azul Marino', code: 'AZM', hex: '#1E293B', imagen_url: '/img/cho01-azul-marino.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/img/cho01-rojo.jpg' },
      ],
      ['S', 'M', 'L', 'XL', 'XXL'],
      { costo: 12500, precio_normal: 27900, precio_mayorista: 21500 },
      [9, 14, 16, 11, 5, 7, 10, 12, 8, 3]
    ),
  },
  {
    id: 3,
    codigo: 'PAC12',
    nombre: 'Pantalón Cargo de Trabajo',
    categoria_id: 3,
    descripcion:
      'Pantalón cargo confeccionado en grafa reforzada de alta resistencia con triple costura, bolsillos laterales con fuelle y pasacintos anchos para jornada intensiva.',
    min_mayorista: 6,
    activo: true,
    created_at: '2026-11-15T09:15:00.000Z',
    variantes: buildVariants(
      3,
      'PAC12',
      [
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/img/pac12-negro.jpg' },
        { nombre: 'Azul Marino', code: 'AZM', hex: '#1E293B', imagen_url: '/img/pac12-azul-marino.jpg' },
      ],
      ['40', '42', '44', '46', '48', '50'],
      { costo: 24000, precio_normal: 49900, precio_mayorista: 39500 },
      [8, 12, 15, 14, 9, 5, 6, 10, 13, 11, 7, 4]
    ),
  },
  {
    id: 4,
    codigo: 'BER12',
    nombre: 'Bermuda Cargo',
    categoria_id: 2,
    descripcion:
      'Bermuda cargo de gabardina resistente con bolsillos laterales con tapa y botón. Cómoda, fresca y durable para uso urbano o laboral.',
    min_mayorista: 6,
    activo: true,
    created_at: '2026-11-18T14:20:00.000Z',
    variantes: buildVariants(
      4,
      'BER12',
      [
        { nombre: 'Beige', code: 'BEI', hex: '#C8B79F', imagen_url: '/img/ber12-beige.jpg' },
        { nombre: 'Verde Oliva', code: 'VOL', hex: '#4D5D3B', imagen_url: '/img/ber12-verde-oliva.jpg' },
      ],
      ['40', '42', '44', '46', '48'],
      { costo: 19500, precio_normal: 41900, precio_mayorista: 33000 },
      [7, 11, 13, 9, 5, 6, 9, 12, 8, 4]
    ),
  },
  {
    id: 5,
    codigo: 'BER02',
    nombre: 'Bermuda Cargo Clásica',
    categoria_id: 2,
    descripcion:
      'Bermuda cargo de corte clásico en gabardina azul marino con costuras reforzadas y bolsillos amplios. Versátil y sobria.',
    min_mayorista: 6,
    activo: true,
    created_at: '2026-11-20T16:00:00.000Z',
    variantes: buildVariants(
      5,
      'BER02',
      [
        { nombre: 'Azul Marino', code: 'AZM', hex: '#1E293B', imagen_url: '/img/ber02-azul-marino.jpg' },
      ],
      ['40', '42', '44', '46', '48'],
      { costo: 18000, precio_normal: 38900, precio_mayorista: 30500 },
      [8, 12, 14, 10, 6]
    ),
  },
];

export const INITIAL_VENTAS = [
  {
    id: 1001,
    fecha: '2026-12-03T15:20:00.000Z',
    medio_pago: 'Transferencia',
    cliente_nota: 'Pedido Taller Norte (mayorista)',
    total: 237000,
    costo_total: 144000,
    ganancia_neta: 93000,
    detalle_ventas: [
      {
        id: 1,
        venta_id: 1001,
        producto_id: 3,
        producto_nombre: 'Pantalón Cargo de Trabajo',
        variante_id: 303,
        color: 'Negro',
        talle: '44',
        cantidad: 6,
        tipo_precio: 'Mayorista',
        precio_unitario: 39500,
        costo_unitario: 24000,
        subtotal: 237000,
      },
    ],
  },
  {
    id: 1002,
    fecha: '2026-12-04T11:05:00.000Z',
    medio_pago: 'Efectivo',
    cliente_nota: 'Venta mostrador',
    total: 88700,
    costo_total: 40500,
    ganancia_neta: 48200,
    detalle_ventas: [
      {
        id: 2,
        venta_id: 1002,
        producto_id: 1,
        producto_nombre: 'Remera Clásica',
        variante_id: 102,
        color: 'Negro',
        talle: 'M',
        cantidad: 1,
        tipo_precio: 'Normal',
        precio_unitario: 18900,
        costo_unitario: 8500,
        subtotal: 18900,
      },
      {
        id: 3,
        venta_id: 1002,
        producto_id: 2,
        producto_nombre: 'Chomba Clásica',
        variante_id: 203,
        color: 'Azul Marino',
        talle: 'L',
        cantidad: 1,
        tipo_precio: 'Normal',
        precio_unitario: 27900,
        costo_unitario: 12500,
        subtotal: 27900,
      },
      {
        id: 4,
        venta_id: 1002,
        producto_id: 4,
        producto_nombre: 'Bermuda Cargo',
        variante_id: 403,
        color: 'Beige',
        talle: '44',
        cantidad: 1,
        tipo_precio: 'Normal',
        precio_unitario: 41900,
        costo_unitario: 19500,
        subtotal: 41900,
      },
    ],
  },
];

export const INITIAL_MOVIMIENTOS_STOCK = [
  {
    id: 5002,
    fecha: '2026-12-04T11:05:00.000Z',
    producto_id: 1,
    producto_nombre: 'Remera Clásica',
    variante_id: 102,
    color: 'Negro',
    talle: 'M',
    tipo: 'Venta',
    diferencia: -1,
    stock_anterior: 19,
    stock_nuevo: 18,
  },
  {
    id: 5001,
    fecha: '2026-12-03T15:20:00.000Z',
    producto_id: 3,
    producto_nombre: 'Pantalón Cargo de Trabajo',
    variante_id: 303,
    color: 'Negro',
    talle: '44',
    tipo: 'Venta',
    diferencia: -6,
    stock_anterior: 21,
    stock_nuevo: 15,
  },
];
