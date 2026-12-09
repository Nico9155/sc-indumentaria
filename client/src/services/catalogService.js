import { supabase, isSupabaseConfigured } from '../lib/supabase';

/**
 * Ensambla los productos públicos con sus imágenes por color y variantes activas,
 * respetando exactamente el contrato que consumen los componentes de la tienda.
 */
function hydratePublicProducts(productRows, imageRows, variantRows) {
  const imagesByProd = new Map();
  for (const img of imageRows) {
    const pid = Number(img.producto_id);
    if (!imagesByProd.has(pid)) imagesByProd.set(pid, []);
    imagesByProd.get(pid).push({
      id: Number(img.id),
      url: img.url,
      public_id: img.public_id ?? null,
      color: img.color ?? null,
      color_hex: img.color_hex ?? null,
      es_principal: Boolean(img.es_principal),
      orden: Number(img.orden) || 0,
    });
  }

  const variantsByProd = new Map();
  for (const v of variantRows) {
    const pid = Number(v.producto_id);
    if (!variantsByProd.has(pid)) variantsByProd.set(pid, []);
    variantsByProd.get(pid).push(v);
  }

  return productRows.map((p) => {
    const pid = Number(p.id);
    const imgs = imagesByProd.get(pid) || [];
    const principalImg = imgs.find((i) => i.es_principal) || imgs[0] || null;

    // Índice rápido de color normalizado -> { url, color_hex }
    const colorMediaMap = new Map();
    for (const img of imgs) {
      if (img.color) {
        const key = img.color.trim().toLowerCase();
        if (!colorMediaMap.has(key)) {
          colorMediaMap.set(key, {
            url: img.url,
            color_hex: img.color_hex || '#1E293B',
          });
        }
      }
    }

    const precioMinorista = Number(p.precio_minorista) || 0;
    const hasMayorista = p.precio_mayorista !== null && p.precio_mayorista !== undefined;
    const precioMayorista = hasMayorista ? Number(p.precio_mayorista) : 0;

    const rawVariants = variantsByProd.get(pid) || [];
    const variantes = rawVariants.map((v) => {
      const colorKey = String(v.color || '').trim().toLowerCase();
      const media = colorMediaMap.get(colorKey);

      return {
        id: Number(v.id),
        producto_id: pid,
        sku: v.sku ?? null,
        color: v.color,
        color_hex: media?.color_hex || '#1E293B',
        talle: v.talle,
        imagen_url: media?.url || principalImg?.url || null,
        stock: Number(v.stock) || 0,
        activa: v.activa ?? true,
        precio_normal: precioMinorista,
        precio_mayorista: precioMayorista,
      };
    });

    return {
      id: pid,
      codigo: p.codigo ?? null,
      nombre: p.nombre,
      slug: p.slug,
      categoria_id: Number(p.categoria_id),
      descripcion: p.descripcion || '',
      destacados: Array.isArray(p.destacados) ? p.destacados : [],
      nota_precio: p.nota_precio ?? null,
      min_mayorista: Number(p.min_mayorista) || 0,
      // catalogo_publico ya filtra WHERE activo = TRUE en PostgreSQL
      activo: true,
      tabla_medidas_url: p.tabla_medidas_url ?? null,
      precio_minorista: precioMinorista,
      precio_mayorista: hasMayorista ? precioMayorista : null,
      imagenes: imgs,
      variantes,
      created_at: p.created_at,
    };
  });
}

/**
 * Carga el catálogo público directamente desde Supabase (sin pasar por Express).
 * Como catalogo_publico es una VIEW sin FK explícitas para PostgREST, ejecuta
 * las 4 consultas en paralelo y ensambla el grafo en memoria.
 */
export async function fetchPublicCatalogFromSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Faltan configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el cliente.'
    );
  }

  const [prodRes, catRes, varRes, imgRes] = await Promise.all([
    supabase
      .from('catalogo_publico')
      .select(
        'id, categoria_id, codigo, nombre, slug, descripcion, destacados, nota_precio, min_mayorista, tabla_medidas_url, precio_minorista, precio_mayorista, created_at'
      )
      .order('id', { ascending: true }),
    supabase
      .from('categorias')
      .select('id, nombre, slug, activa')
      .eq('activa', true)
      .order('id', { ascending: true }),
    supabase
      .from('producto_variantes')
      .select('id, producto_id, talle, color, sku, stock, activa')
      .eq('activa', true)
      .order('id', { ascending: true }),
    supabase
      .from('producto_imagenes')
      .select('id, producto_id, url, public_id, color, color_hex, es_principal, orden')
      .order('producto_id', { ascending: true })
      .order('orden', { ascending: true })
      .order('id', { ascending: true }),
  ]);

  const firstError = prodRes.error || catRes.error || varRes.error || imgRes.error;
  if (firstError) {
    throw new Error(firstError.message || 'No se pudo cargar el catálogo desde Supabase.');
  }

  const categorias = (catRes.data || []).map((c) => ({
    id: Number(c.id),
    nombre: c.nombre,
    slug: c.slug,
    activa: Boolean(c.activa ?? true),
  }));

  const productos = hydratePublicProducts(
    prodRes.data || [],
    imgRes.data || [],
    varRes.data || []
  );

  return { categorias, productos };
}
