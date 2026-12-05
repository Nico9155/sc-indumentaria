// Catálogo real de SC Indumentaria — Estructura lista para migrar a PostgreSQL (Supabase).
// Todas las variantes arrancan con stock = 0 (modalidad "Disponible por pedido").

export const INITIAL_CATEGORIAS = [
  { id: 1, nombre: 'Pantalones', slug: 'pantalones' },
  { id: 2, nombre: 'Bermudas', slug: 'bermudas' },
  { id: 3, nombre: 'Remeras y Chombas', slug: 'remeras-y-chombas' },
  { id: 4, nombre: 'Abrigo', slug: 'abrigo' },
  { id: 5, nombre: 'Accesorios', slug: 'accesorios' },
];

function buildVariants(productoId, codigo, colors, talles, pricing) {
  const variantes = [];
  let seq = 1;
  colors.forEach((c) => {
    talles.forEach((talle) => {
      variantes.push({
        id: productoId * 1000 + seq++,
        producto_id: productoId,
        sku: `${codigo}-${c.code}-${String(talle).replace(/\s+/g, '')}`,
        color: c.nombre,
        color_hex: c.hex,
        talle: String(talle),
        imagen_url: c.imagen_url,
        stock: 0,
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
    codigo: 'SC-PAN-01',
    nombre: 'Pantalón Cargo',
    categoria_id: 1,
    descripcion:
      'Pantalón cargo de uso intensivo confeccionado en gabardina de 8 oz (100% algodón) con acabado sanforizado que mantiene la forma y el color lavado tras lavado.',
    destacados: [
      '100% Algodón · Gabardina 8 oz',
      '6 bolsillos con fuelle y abrojo',
      'Costuras reforzadas (+20 atraques)',
      'Refuerzo en entrepierna',
      '5 pasacintos atracados',
    ],
    nota_precio: null,
    min_mayorista: 5,
    activo: true,
    created_at: '2026-12-05T10:00:00.000Z',
    tabla_medidas_url: '/productos/tabla-pantalon-cargo.jpeg',
    variantes: buildVariants(
      1,
      'SCPAN',
      [
        { nombre: 'Azul', code: 'AZU', hex: '#1E293B', imagen_url: '/productos/pantalon-cargo-azul.jpg' },
        { nombre: 'Beige', code: 'BEI', hex: '#C2B299', imagen_url: '/productos/pantalon-cargo-beige.jpg' },
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/pantalon-cargo-negro.jpg' },
        { nombre: 'Verde', code: 'VER', hex: '#4B553A', imagen_url: '/productos/pantalon-cargo-verde.jpg' },
        { nombre: 'Gris', code: 'GRI', hex: '#6B7280', imagen_url: '/productos/pantalon-cargo-gris.jpg' },
      ],
      ['38', '40', '42', '44', '46', '48', '50', '52', '54', '56', '58', '60', '62'],
      { costo: 27450, precio_normal: 45000, precio_mayorista: 40000 }
    ),
  },
  {
    id: 2,
    codigo: 'SC-BER-01',
    nombre: 'Bermuda Cargo',
    categoria_id: 2,
    descripcion:
      'Bermuda cargo en gabardina 8 oz (100% algodón) que combina frescura y máxima resistencia. Acabado sanforizado antiencogimiento y color duradero para jornadas exigentes o uso outdoor.',
    destacados: [
      '100% Algodón · Gabardina 8 oz',
      '6 bolsillos con fuelle y abrojo',
      'Costuras reforzadas (+20 atraques)',
      'Refuerzo en entrepierna',
      '5 pasacintos atracados',
    ],
    nota_precio: null,
    min_mayorista: 5,
    activo: true,
    created_at: '2026-12-05T10:05:00.000Z',
    tabla_medidas_url: '/productos/tabla-bermuda-cargo.jpeg',
    variantes: buildVariants(
      2,
      'SCBER',
      [
        { nombre: 'Azul', code: 'AZU', hex: '#1E293B', imagen_url: '/productos/bermuda-cargo-azul.jpg' },
        { nombre: 'Beige', code: 'BEI', hex: '#C2B299', imagen_url: '/productos/bermuda-cargo-beige.jpg' },
        { nombre: 'Verde', code: 'VER', hex: '#4B553A', imagen_url: '/productos/bermuda-cargo-verde.jpg' },
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/bermuda-cargo-negro.jpg' },
      ],
      ['38', '40', '42', '44', '46', '48', '50', '52', '54', '56', '58', '60', '62', '64'],
      { costo: 22850, precio_normal: 35000, precio_mayorista: 30000 }
    ),
  },
  {
    id: 3,
    codigo: 'SC-REM-01',
    nombre: 'Remera Algodón Peinado 24/1',
    categoria_id: 3,
    descripcion:
      'Remera de jersey 24/1 100% algodón peinado, suave y fresca al contacto con la piel. Tejido liviano y respirable que mantiene su forma tras múltiples lavados, ideal para uso diario o uniforme.',
    destacados: [
      '100% Algodón Peinado',
      'Jersey 24/1 liviano y respirable',
      'Cuello a la base · Mangas cortas',
      'Alta resistencia a los lavados',
    ],
    nota_precio: null,
    min_mayorista: 10,
    activo: true,
    created_at: '2026-12-05T10:10:00.000Z',
    tabla_medidas_url: '/productos/tabla-remera.jpeg',
    variantes: buildVariants(
      3,
      'SCREM',
      [
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/remera-algodon-negro.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/productos/remera-algodon-rojo.jpg' },
        { nombre: 'Blanco', code: 'BLA', hex: '#F8FAFC', imagen_url: '/productos/remera-algodon-blanco.jpg' },
        { nombre: 'Azul marino', code: 'AZM', hex: '#1E293B', imagen_url: '/productos/remera-algodon-azul-marino.jpg' },
      ],
      ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
      { costo: 8800, precio_normal: 15000, precio_mayorista: 13000 }
    ),
  },
  {
    id: 4,
    codigo: 'SC-CHO-01',
    nombre: 'Chomba de Piqué',
    categoria_id: 3,
    descripcion:
      'Chomba clásica en piqué 100% algodón que combina suavidad, frescura y resistencia. Cuenta con cuello de ribb a tono, puños tejidos y cartera con botones para un estilo prolijo y profesional.',
    destacados: [
      '100% Algodón · Tela Piqué',
      'Cuello de ribb a tono',
      'Puños tejidos',
      'Cartera con botones',
    ],
    nota_precio: null,
    min_mayorista: 10,
    activo: true,
    created_at: '2026-12-05T10:15:00.000Z',
    tabla_medidas_url: '/productos/tabla-chomba.webp',
    variantes: buildVariants(
      4,
      'SCCHO',
      [
        { nombre: 'Azul marino', code: 'AZM', hex: '#1E293B', imagen_url: '/productos/chomba-pique-azul-marino.jpg' },
        { nombre: 'Gris', code: 'GRI', hex: '#9CA3AF', imagen_url: '/productos/chomba-pique-gris.jpg' },
        { nombre: 'Blanco', code: 'BLA', hex: '#F8FAFC', imagen_url: '/productos/chomba-pique-blanco.jpg' },
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/chomba-pique-negro.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/productos/chomba-pique-rojo.jpg' },
        { nombre: 'Verde', code: 'VER', hex: '#1F4D36', imagen_url: '/productos/chomba-pique-verde.jpg' },
      ],
      ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
      { costo: 15400, precio_normal: 25000, precio_mayorista: 20000 }
    ),
  },
  {
    id: 5,
    codigo: 'SC-BUZ-01',
    nombre: 'Buzo de Frisa Invisible',
    categoria_id: 4,
    descripcion:
      'Buzo abrigado confeccionado en frisa algodón y poliéster (70/30) que brinda suavidad y alta durabilidad. Mantiene su forma frente al uso intensivo y los lavados frecuentes.',
    destacados: [
      '70% Algodón / 30% Poliéster',
      'Frisa invisible abrigada',
      'Cuello a la base',
      'Cuello y puños en morley al tono',
    ],
    nota_precio: null,
    min_mayorista: 5,
    activo: true,
    created_at: '2026-12-05T10:20:00.000Z',
    tabla_medidas_url: '/productos/tabla-buzo.jpeg',
    variantes: buildVariants(
      5,
      'SCBUZ',
      [
        { nombre: 'Verde', code: 'VER', hex: '#1F4D36', imagen_url: '/productos/buzo-frisa-verde.jpg' },
        { nombre: 'Gris', code: 'GRI', hex: '#9CA3AF', imagen_url: '/productos/buzo-frisa-gris.jpg' },
        { nombre: 'Blanco', code: 'BLA', hex: '#F8FAFC', imagen_url: '/productos/buzo-frisa-blanco.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/productos/buzo-frisa-rojo.jpg' },
        { nombre: 'Azul marino', code: 'AZM', hex: '#1E293B', imagen_url: '/productos/buzo-frisa-azul-marino.jpg' },
      ],
      ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
      { costo: 17200, precio_normal: 27000, precio_mayorista: 25000 }
    ),
  },
  {
    id: 6,
    codigo: 'SC-GOR-01',
    nombre: 'Gorra de Gabardina',
    categoria_id: 5,
    descripcion:
      'Gorra clásica confeccionada en gabardina resistente con visera curva y ajuste regulable. Ideal para trabajo al aire libre, equipos y uso diario.',
    destacados: [
      'Gabardina resistente',
      'Talle único regulable',
      'Visera curva',
      '8 colores disponibles',
    ],
    nota_precio: null,
    min_mayorista: 5,
    activo: true,
    created_at: '2026-12-05T10:25:00.000Z',
    tabla_medidas_url: null,
    variantes: buildVariants(
      6,
      'SCGOR',
      [
        { nombre: 'Blanco', code: 'BLA', hex: '#F8FAFC', imagen_url: '/productos/gorra-gabardina-blanco.jpg' },
        { nombre: 'Naranja', code: 'NAR', hex: '#EA580C', imagen_url: '/productos/gorra-gabardina-naranja.jpg' },
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/gorra-gabardina-negro.jpg' },
        { nombre: 'Azul Francia', code: 'AZF', hex: '#1D4ED8', imagen_url: '/productos/gorra-gabardina-azul-francia.jpg' },
        { nombre: 'Verde lima', code: 'VLI', hex: '#65A30D', imagen_url: '/productos/gorra-gabardina-verde-lima.jpg' },
        { nombre: 'Verde oscuro', code: 'VOS', hex: '#14532D', imagen_url: '/productos/gorra-gabardina-verde-oscuro.jpg' },
        { nombre: 'Beige', code: 'BEI', hex: '#C2B299', imagen_url: '/productos/gorra-gabardina-beige.jpg' },
        { nombre: 'Rojo', code: 'ROJ', hex: '#B91C1C', imagen_url: '/productos/gorra-gabardina-rojo.jpg' },
      ],
      ['Talle único'],
      { costo: 2720, precio_normal: 5000, precio_mayorista: 4000 }
    ),
  },
  {
    id: 7,
    codigo: 'SC-GUA-01',
    nombre: 'Guante Nitrilo Negro Descartable (Caja x 100 u.)',
    categoria_id: 5,
    descripcion:
      'Guantes descartables de nitrilo negro de alta resistencia y excelente agarre. Presentación en caja dispensadora por 100 unidades, ideales para talleres, mecánica, gastronomía e higiene.',
    destacados: [
      'Caja x 100 unidades',
      'Nitrilo negro resistente',
      'Descartable · Buen agarre',
      'Talle único',
    ],
    nota_precio: 'Precio por caja de 100 unidades',
    min_mayorista: 0,
    activo: true,
    created_at: '2026-12-05T10:30:00.000Z',
    tabla_medidas_url: null,
    variantes: buildVariants(
      7,
      'SCGUA',
      [
        { nombre: 'Negro', code: 'NEG', hex: '#111827', imagen_url: '/productos/guante-nitrilo-negro.jpg' },
      ],
      ['Talle único'],
      { costo: 5500, precio_normal: 10000, precio_mayorista: 0 }
    ),
  },
];

export const INITIAL_VENTAS = [];

export const INITIAL_MOVIMIENTOS_STOCK = [];

export const INITIAL_PEDIDOS_PROVEEDOR = [];
