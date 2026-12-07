import { pool } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';

function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Ensambla productos con sus imágenes por color y variantes.
 * Cuando includeCost = false (catálogo público), omite por completo los precios de costo.
 */
function hydrateProducts(productRows, imageRows, variantRows, { includeCost = false } = {}) {
  const imagesByProd = new Map();
  for (const img of imageRows) {
    const pid = Number(img.producto_id);
    if (!imagesByProd.has(pid)) imagesByProd.set(pid, []);
    imagesByProd.get(pid).push({
      id: Number(img.id),
      url: img.url,
      public_id: img.public_id,
      color: img.color,
      color_hex: img.color_hex,
      es_principal: img.es_principal,
      orden: img.orden,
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

    const precioMinorista = Number(p.precio_minorista);
    const precioMayorista =
      p.precio_mayorista !== null ? Number(p.precio_mayorista) : 0;
    const precioCosto = Number(p.precio_costo);

    const rawVariants = variantsByProd.get(pid) || [];
    const variantes = rawVariants.map((v) => {
      const colorKey = String(v.color || '').trim().toLowerCase();
      const media = colorMediaMap.get(colorKey);

      const formattedVariant = {
        id: Number(v.id),
        producto_id: pid,
        sku: v.sku,
        color: v.color,
        color_hex: media?.color_hex || '#1E293B',
        talle: v.talle,
        imagen_url: media?.url || principalImg?.url || null,
        stock: Number(v.stock),
        activa: v.activa,
        precio_normal: precioMinorista,
        precio_mayorista: precioMayorista,
      };

      if (includeCost) {
        formattedVariant.costo = precioCosto;
      }

      return formattedVariant;
    });

    const formattedProduct = {
      id: pid,
      codigo: p.codigo,
      nombre: p.nombre,
      slug: p.slug,
      categoria_id: Number(p.categoria_id),
      descripcion: p.descripcion || '',
      destacados: Array.isArray(p.destacados) ? p.destacados : [],
      nota_precio: p.nota_precio,
      min_mayorista: Number(p.min_mayorista) || 0,
      activo: p.activo,
      tabla_medidas_url: p.tabla_medidas_url,
      precio_minorista: precioMinorista,
      precio_mayorista: p.precio_mayorista !== null ? precioMayorista : null,
      imagenes: imgs,
      variantes,
      created_at: p.created_at,
      updated_at: p.updated_at,
    };

    if (includeCost) {
      formattedProduct.precio_costo = precioCosto;
    }

    return formattedProduct;
  });
}

/**
 * Obtiene categorías y productos activos para la tienda pública (sin exponer costos).
 */
export async function getPublicCatalog() {
  const [catRes, prodRes, imgRes, varRes] = await Promise.all([
    pool.query(
      `SELECT id, nombre, slug, activa
       FROM categorias
       WHERE activa = TRUE
       ORDER BY id ASC`
    ),
    pool.query(
      `SELECT id, categoria_id, codigo, nombre, slug, descripcion, destacados,
              nota_precio, min_mayorista, tabla_medidas_url,
              precio_minorista, precio_mayorista, activo, created_at, updated_at
       FROM productos
       WHERE activo = TRUE
       ORDER BY id ASC`
    ),
    pool.query(
      `SELECT pi.id, pi.producto_id, pi.url, pi.public_id, pi.color, pi.color_hex,
              pi.es_principal, pi.orden
       FROM producto_imagenes pi
       JOIN productos p ON p.id = pi.producto_id
       WHERE p.activo = TRUE
       ORDER BY pi.producto_id ASC, pi.orden ASC, pi.id ASC`
    ),
    pool.query(
      `SELECT pv.id, pv.producto_id, pv.talle, pv.color, pv.sku, pv.stock, pv.activa
       FROM producto_variantes pv
       JOIN productos p ON p.id = pv.producto_id
       WHERE p.activo = TRUE AND pv.activa = TRUE
       ORDER BY pv.id ASC`
    ),
  ]);

  const categorias = catRes.rows.map((c) => ({
    id: Number(c.id),
    nombre: c.nombre,
    slug: c.slug,
    activa: c.activa,
  }));

  const productos = hydrateProducts(prodRes.rows, imgRes.rows, varRes.rows, {
    includeCost: false,
  });

  return { categorias, productos };
}

/**
 * Obtiene todas las categorías y productos (activos e inactivos, incluyendo costos) para Admin.
 */
export async function getAdminCatalog() {
  const [catRes, prodRes, imgRes, varRes] = await Promise.all([
    pool.query(
      `SELECT id, nombre, slug, activa
       FROM categorias
       ORDER BY id ASC`
    ),
    pool.query(
      `SELECT id, categoria_id, codigo, nombre, slug, descripcion, destacados,
              nota_precio, min_mayorista, tabla_medidas_url,
              precio_costo, precio_minorista, precio_mayorista, activo,
              created_at, updated_at
       FROM productos
       ORDER BY id ASC`
    ),
    pool.query(
      `SELECT id, producto_id, url, public_id, color, color_hex, es_principal, orden
       FROM producto_imagenes
       ORDER BY producto_id ASC, orden ASC, id ASC`
    ),
    pool.query(
      `SELECT id, producto_id, talle, color, sku, stock, activa
       FROM producto_variantes
       ORDER BY id ASC`
    ),
  ]);

  const categorias = catRes.rows.map((c) => ({
    id: Number(c.id),
    nombre: c.nombre,
    slug: c.slug,
    activa: c.activa,
  }));

  const productos = hydrateProducts(prodRes.rows, imgRes.rows, varRes.rows, {
    includeCost: true,
  });

  return { categorias, productos };
}

/**
 * Crea un producto con sus imágenes por color, variantes y movimientos de stock inicial.
 */
export async function createProductWithVariants(data, userId) {
  const nombre = String(data.nombre || '').trim();
  if (!nombre) {
    throw new AppError('El nombre del producto es obligatorio.', 400);
  }

  const categoriaId = Number(data.categoria_id);
  if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
    throw new AppError('Debés seleccionar una categoría válida.', 400);
  }

  const rawVariants = Array.isArray(data.variantes) ? data.variantes : [];
  const validVariants = rawVariants.filter(
    (v) => String(v.color || '').trim() && String(v.talle || '').trim()
  );
  if (validVariants.length === 0) {
    throw new AppError('El producto debe incluir al menos una variante (color y talle).', 400);
  }

  // Tomar precios a nivel producto o desde la primera variante enviada por el formulario
  const firstVar = validVariants[0];
  const precioCosto = Math.max(
    0,
    Number(data.precio_costo ?? firstVar.costo ?? 0) || 0
  );
  const precioMinorista = Math.max(
    0,
    Number(data.precio_minorista ?? firstVar.precio_normal ?? 0) || 0
  );

  const rawMayorista = data.precio_mayorista ?? firstVar.precio_mayorista;
  let precioMayorista =
    rawMayorista === null || rawMayorista === undefined || rawMayorista === ''
      ? null
      : Math.max(0, Number(rawMayorista) || 0);

  if (precioMayorista === 0) {
    precioMayorista = null;
  }
  if (precioMayorista !== null && precioMayorista > precioMinorista) {
    throw new AppError('El precio mayorista no puede superar al precio minorista.', 400);
  }

  const codigo = String(data.codigo || '').trim()
    ? String(data.codigo).trim().toUpperCase()
    : null;
  const descripcion = String(data.descripcion || '').trim() || null;
  const destacados = Array.isArray(data.destacados)
    ? data.destacados.map((d) => String(d).trim()).filter(Boolean)
    : [];
  const notaPrecio = String(data.nota_precio || '').trim() || null;
  const minMayorista =
    precioMayorista !== null ? Math.max(0, Number(data.min_mayorista) || 0) : 0;
  const tablaMedidasUrl = String(data.tabla_medidas_url || '').trim() || null;

  const baseSlug = slugify(nombre) || `producto-${Date.now()}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Garantizar slug único si ya existe uno igual
    let finalSlug = baseSlug;
    const slugCheck = await client.query(
      'SELECT COUNT(*)::int AS cnt FROM productos WHERE slug = $1 OR slug LIKE $2',
      [baseSlug, `${baseSlug}-%`]
    );
    if (slugCheck.rows[0].cnt > 0) {
      finalSlug = `${baseSlug}-${Date.now().toString().slice(-5)}`;
    }

    const prodInsert = await client.query(
      `INSERT INTO productos (
         categoria_id, codigo, nombre, slug, descripcion, destacados,
         nota_precio, min_mayorista, tabla_medidas_url,
         precio_costo, precio_minorista, precio_mayorista, activo
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE)
       RETURNING *`,
      [
        categoriaId,
        codigo,
        nombre,
        finalSlug,
        descripcion,
        destacados,
        notaPrecio,
        minMayorista,
        tablaMedidasUrl,
        precioCosto,
        precioMinorista,
        precioMayorista,
      ]
    );

    const newProd = prodInsert.rows[0];
    const prodId = Number(newProd.id);

    // Extraer colores únicos para registrar sus imágenes en producto_imagenes
    const seenColors = new Set();
    const seenUrls = new Set();
    let orden = 0;

    for (const v of validVariants) {
      const colorName = String(v.color).trim();
      const colorKey = colorName.toLowerCase();
      if (seenColors.has(colorKey)) continue;
      seenColors.add(colorKey);

      const url = String(v.imagen_url || '').trim();
      if (!url || seenUrls.has(url)) continue;
      seenUrls.add(url);

      const rawHex = String(v.color_hex || '').trim();
      const colorHex = /^#[0-9A-Fa-f]{6}$/.test(rawHex) ? rawHex : '#1E293B';
      const esPrincipal = orden === 0;

      await client.query(
        `INSERT INTO producto_imagenes (
           producto_id, url, color, color_hex, es_principal, orden
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [prodId, url, colorName, colorHex, esPrincipal, orden]
      );
      orden += 1;
    }

    // Insertar cada variante y, si arranca con stock > 0, auditar su movimiento inicial
    for (const v of validVariants) {
      const colorName = String(v.color).trim();
      const talleName = String(v.talle).trim();
      const rawSku = String(v.sku || '').trim();
      const sku = rawSku ? rawSku.toUpperCase() : null;
      const initialStock = Math.max(0, Math.trunc(Number(v.stock) || 0));

      const varInsert = await client.query(
        `INSERT INTO producto_variantes (
           producto_id, talle, color, sku, stock, activa
         )
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id`,
        [prodId, talleName, colorName, sku, initialStock]
      );

      const varId = Number(varInsert.rows[0].id);

      if (initialStock > 0) {
        await client.query(
          `INSERT INTO movimientos_inventario (
             variante_id, usuario_id, tipo, cantidad,
             stock_anterior, stock_nuevo, motivo
           )
           VALUES ($1, $2, 'ENTRADA', $3, 0, $3, 'Stock inicial al dar de alta el producto')`,
          [varId, userId, initialStock]
        );
      }
    }

    await client.query('COMMIT');

    // Devolver el producto recién creado con toda su estructura hidratada
    const [imgRes, varRes] = await Promise.all([
      pool.query(
        `SELECT id, producto_id, url, public_id, color, color_hex, es_principal, orden
         FROM producto_imagenes
         WHERE producto_id = $1
         ORDER BY orden ASC, id ASC`,
        [prodId]
      ),
      pool.query(
        `SELECT id, producto_id, talle, color, sku, stock, activa
         FROM producto_variantes
         WHERE producto_id = $1
         ORDER BY id ASC`,
        [prodId]
      ),
    ]);

    return hydrateProducts([newProd], imgRes.rows, varRes.rows, {
      includeCost: true,
    })[0];
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Actualiza datos base y precios vigentes de un producto existente.
 */
export async function updateProductById(productId, data) {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID de producto inválido.', 400);
  }

  const existingRes = await pool.query('SELECT * FROM productos WHERE id = $1', [id]);
  const existing = existingRes.rows[0];
  if (!existing) {
    throw new AppError('Producto no encontrado.', 404);
  }

  const nombre = data.nombre !== undefined ? String(data.nombre).trim() : existing.nombre;
  if (!nombre) {
    throw new AppError('El nombre del producto no puede quedar vacío.', 400);
  }

  const categoriaId =
    data.categoria_id !== undefined ? Number(data.categoria_id) : Number(existing.categoria_id);
  const codigo =
    data.codigo !== undefined
      ? String(data.codigo || '').trim()
        ? String(data.codigo).trim().toUpperCase()
        : null
      : existing.codigo;
  const descripcion =
    data.descripcion !== undefined
      ? String(data.descripcion || '').trim() || null
      : existing.descripcion;
  const destacados =
    data.destacados !== undefined
      ? Array.isArray(data.destacados)
        ? data.destacados.map((d) => String(d).trim()).filter(Boolean)
        : []
      : existing.destacados;
  const notaPrecio =
    data.nota_precio !== undefined
      ? String(data.nota_precio || '').trim() || null
      : existing.nota_precio;
  const tablaMedidasUrl =
    data.tabla_medidas_url !== undefined
      ? String(data.tabla_medidas_url || '').trim() || null
      : existing.tabla_medidas_url;

  const precioCosto =
    data.precio_costo !== undefined
      ? Math.max(0, Number(data.precio_costo) || 0)
      : Number(existing.precio_costo);
  const precioMinorista =
    data.precio_minorista !== undefined
      ? Math.max(0, Number(data.precio_minorista) || 0)
      : Number(existing.precio_minorista);

  let precioMayorista = existing.precio_mayorista !== null ? Number(existing.precio_mayorista) : null;
  if (data.precio_mayorista !== undefined) {
    if (
      data.precio_mayorista === null ||
      data.precio_mayorista === '' ||
      Number(data.precio_mayorista) === 0
    ) {
      precioMayorista = null;
    } else {
      precioMayorista = Math.max(0, Number(data.precio_mayorista) || 0);
    }
  }

  if (precioMayorista !== null && precioMayorista > precioMinorista) {
    throw new AppError('El precio mayorista no puede superar al precio minorista.', 400);
  }

  const minMayorista =
    data.min_mayorista !== undefined
      ? Math.max(0, Number(data.min_mayorista) || 0)
      : Number(existing.min_mayorista);

  const updatedRes = await pool.query(
    `UPDATE productos
     SET categoria_id = $1,
         codigo = $2,
         nombre = $3,
         descripcion = $4,
         destacados = $5,
         nota_precio = $6,
         min_mayorista = $7,
         tabla_medidas_url = $8,
         precio_costo = $9,
         precio_minorista = $10,
         precio_mayorista = $11
     WHERE id = $12
     RETURNING *`,
    [
      categoriaId,
      codigo,
      nombre,
      descripcion,
      destacados,
      notaPrecio,
      minMayorista,
      tablaMedidasUrl,
      precioCosto,
      precioMinorista,
      precioMayorista,
      id,
    ]
  );

  const [imgRes, varRes] = await Promise.all([
    pool.query(
      `SELECT id, producto_id, url, public_id, color, color_hex, es_principal, orden
       FROM producto_imagenes
       WHERE producto_id = $1
       ORDER BY orden ASC, id ASC`,
      [id]
    ),
    pool.query(
      `SELECT id, producto_id, talle, color, sku, stock, activa
       FROM producto_variantes
       WHERE producto_id = $1
       ORDER BY id ASC`,
      [id]
    ),
  ]);

  return hydrateProducts([updatedRes.rows[0]], imgRes.rows, varRes.rows, {
    includeCost: true,
  })[0];
}

/**
 * Baja / alta lógica de un producto (activo = true / false) sin borrar historial.
 */
export async function toggleProductActiveStatus(productId, explicitActive) {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID de producto inválido.', 400);
  }

  const hasExplicit = typeof explicitActive === 'boolean';
  const result = hasExplicit
    ? await pool.query(
        'UPDATE productos SET activo = $2 WHERE id = $1 RETURNING id, nombre, activo',
        [id, explicitActive]
      )
    : await pool.query(
        'UPDATE productos SET activo = NOT activo WHERE id = $1 RETURNING id, nombre, activo',
        [id]
      );

  if (result.rows.length === 0) {
    throw new AppError('Producto no encontrado.', 404);
  }

  return {
    id: Number(result.rows[0].id),
    nombre: result.rows[0].nombre,
    activo: result.rows[0].activo,
  };
}
