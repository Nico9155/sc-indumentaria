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

const COLOR_HEX_FALLBACKS = [
  ['azul marino', '#1E293B'],
  ['azul francia', '#1D4ED8'],
  ['azul', '#1E3A8A'],
  ['negro', '#111827'],
  ['blanco', '#F8FAFC'],
  ['gris melange', '#9CA3AF'],
  ['gris', '#6B7280'],
  ['rojo', '#B91C1C'],
  ['bordo', '#7F1D1D'],
  ['verde oscuro', '#14532D'],
  ['verde lima', '#65A30D'],
  ['verde oliva', '#4B553A'],
  ['verde militar', '#4B553A'],
  ['verde', '#1F4D36'],
  ['beige', '#C2B299'],
  ['arena', '#C2B299'],
  ['caqui', '#C2B299'],
  ['marron', '#78350F'],
  ['naranja', '#EA580C'],
  ['amarillo', '#EAB308'],
  ['celeste', '#38BDF8'],
  ['rosa', '#F472B6'],
  ['violeta', '#7C3AED'],
];

function inferColorHex(colorName) {
  const normalized = String(colorName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  for (const [key, hex] of COLOR_HEX_FALLBACKS) {
    if (normalized === key || normalized.includes(key)) {
      return hex;
    }
  }
  return '#1E293B';
}

function sanitizeHex(rawHex, colorName) {
  const trimmed = String(rawHex || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return inferColorHex(colorName);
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
            color_hex: img.color_hex || inferColorHex(img.color),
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
        color_hex: media?.color_hex || inferColorHex(v.color),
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

async function fetchHydratedAdminProductById(prodId, dbClient = pool) {
  const [prodRes, imgRes, varRes] = await Promise.all([
    dbClient.query('SELECT * FROM productos WHERE id = $1', [prodId]),
    dbClient.query(
      `SELECT id, producto_id, url, public_id, color, color_hex, es_principal, orden
       FROM producto_imagenes
       WHERE producto_id = $1
       ORDER BY orden ASC, id ASC`,
      [prodId]
    ),
    dbClient.query(
      `SELECT id, producto_id, talle, color, sku, stock, activa
       FROM producto_variantes
       WHERE producto_id = $1
       ORDER BY id ASC`,
      [prodId]
    ),
  ]);

  if (prodRes.rows.length === 0) return null;
  return hydrateProducts(prodRes.rows, imgRes.rows, varRes.rows, {
    includeCost: true,
  })[0];
}

/**
 * Normaliza la entrada de colores y talles (admite { colores, talles } o formato legado { variantes }).
 */
function parseColorsAndSizesPayload(data) {
  const hasStructuredColors = Array.isArray(data.colores);
  const hasStructuredSizes = Array.isArray(data.talles);

  if (hasStructuredColors || hasStructuredSizes) {
    const rawColores = Array.isArray(data.colores) ? data.colores : [];
    const rawTalles = Array.isArray(data.talles) ? data.talles : [];

    const seenColorKeys = new Set();
    const colores = [];
    for (const item of rawColores) {
      const isObj = item && typeof item === 'object';
      const colorName = String(isObj ? item.color || '' : item || '').trim();
      if (!colorName) continue;
      if (colorName.length > 60) {
        throw new AppError(`El color "${colorName}" supera los 60 caracteres.`, 400);
      }
      const key = colorName.toLowerCase();
      if (seenColorKeys.has(key)) continue;
      seenColorKeys.add(key);

      const originalColor = isObj && item.original_color
        ? String(item.original_color).trim()
        : null;

      colores.push({
        color: colorName,
        original_color: originalColor || null,
        color_hex: sanitizeHex(isObj ? item.color_hex : null, colorName),
        imagen_url: isObj ? String(item.imagen_url || '').trim() : '',
        es_principal: Boolean(isObj && item.es_principal),
        activa: isObj && typeof item.activa === 'boolean' ? item.activa : true,
      });
    }

    const seenTalleKeys = new Set();
    const talles = [];
    for (const item of rawTalles) {
      const isObj = item && typeof item === 'object';
      const talleName = String(isObj ? item.talle || '' : item || '').trim();
      if (!talleName) continue;
      if (talleName.length > 30) {
        throw new AppError(`El talle "${talleName}" supera los 30 caracteres.`, 400);
      }
      const key = talleName.toLowerCase();
      if (seenTalleKeys.has(key)) continue;
      seenTalleKeys.add(key);

      const originalTalle = isObj && item.original_talle
        ? String(item.original_talle).trim()
        : null;

      talles.push({
        talle: talleName,
        original_talle: originalTalle || null,
        activa: isObj && typeof item.activa === 'boolean' ? item.activa : true,
      });
    }

    if (colores.length === 0) {
      throw new AppError('La prenda debe tener al menos un color.', 400);
    }
    if (talles.length === 0) {
      throw new AppError('La prenda debe tener al menos un talle.', 400);
    }

    if (!colores.some((c) => c.activa) || !talles.some((t) => t.activa)) {
      // Permitido si el admin quiere ocultar colores/talles puntuales, pero al menos existen en catálogo
    }

    return { colores, talles, explicitVariantMap: new Map() };
  }

  // Formato legado: variantes: [{ color, color_hex, imagen_url, talle, stock, sku }]
  const rawVariants = Array.isArray(data.variantes) ? data.variantes : [];
  const validVariants = rawVariants.filter(
    (v) => String(v?.color || '').trim() && String(v?.talle || '').trim()
  );

  if (validVariants.length === 0) {
    throw new AppError(
      'El producto debe incluir al menos un color y un talle.',
      400
    );
  }

  const coloresMap = new Map();
  const tallesMap = new Map();
  const explicitVariantMap = new Map();

  for (const v of validVariants) {
    const colorName = String(v.color).trim();
    const talleName = String(v.talle).trim();
    const colorKey = colorName.toLowerCase();
    const talleKey = talleName.toLowerCase();

    if (!coloresMap.has(colorKey)) {
      coloresMap.set(colorKey, {
        color: colorName,
        original_color: null,
        color_hex: sanitizeHex(v.color_hex, colorName),
        imagen_url: String(v.imagen_url || '').trim(),
        es_principal: coloresMap.size === 0,
        activa: typeof v.activa === 'boolean' ? v.activa : true,
      });
    } else if (!coloresMap.get(colorKey).imagen_url && String(v.imagen_url || '').trim()) {
      coloresMap.get(colorKey).imagen_url = String(v.imagen_url).trim();
    }

    if (!tallesMap.has(talleKey)) {
      tallesMap.set(talleKey, {
        talle: talleName,
        original_talle: null,
        activa: true,
      });
    }

    const rawSku = String(v.sku || '').trim();
    explicitVariantMap.set(`${colorKey}::${talleKey}`, {
      stock: Math.max(0, Math.trunc(Number(v.stock) || 0)),
      sku: rawSku ? rawSku.toUpperCase() : null,
      activa: typeof v.activa === 'boolean' ? v.activa : true,
    });
  }

  return {
    colores: Array.from(coloresMap.values()),
    talles: Array.from(tallesMap.values()),
    explicitVariantMap,
    firstLegacyVariant: validVariants[0],
  };
}

/**
 * Sincroniza imágenes por color y matriz completa (color × talle) en producto_variantes
 * dentro de una transacción abierta, sin pisar ni eliminar stock existente.
 */
async function syncImagesAndStockMatrix(
  client,
  prodId,
  { colores, talles, explicitVariantMap, userId, isCreate = false }
) {
  // 1. En edición, aplicar renombres in-place de colores o talles existentes sin perder IDs ni stock
  if (!isCreate) {
    for (const c of colores) {
      if (
        c.original_color &&
        c.original_color.toLowerCase() !== c.color.toLowerCase()
      ) {
        const collision = await client.query(
          `SELECT 1 FROM producto_variantes
           WHERE producto_id = $1 AND LOWER(TRIM(color)) = LOWER($2)
           LIMIT 1`,
          [prodId, c.color]
        );
        if (collision.rows.length === 0) {
          await client.query(
            `UPDATE producto_variantes
             SET color = $1
             WHERE producto_id = $2 AND LOWER(TRIM(color)) = LOWER($3)`,
            [c.color, prodId, c.original_color]
          );
        }
      }
      // Normalizar capitalización de visualización si cambió (ej. "azul" -> "Azul")
      await client.query(
        `UPDATE producto_variantes
         SET color = $1
         WHERE producto_id = $2
           AND LOWER(TRIM(color)) = LOWER($1)
           AND color <> $1`,
        [c.color, prodId]
      );
    }

    for (const t of talles) {
      if (
        t.original_talle &&
        t.original_talle.toLowerCase() !== t.talle.toLowerCase()
      ) {
        const collision = await client.query(
          `SELECT 1 FROM producto_variantes
           WHERE producto_id = $1 AND LOWER(TRIM(talle)) = LOWER($2)
           LIMIT 1`,
          [prodId, t.talle]
        );
        if (collision.rows.length === 0) {
          await client.query(
            `UPDATE producto_variantes
             SET talle = $1
             WHERE producto_id = $2 AND LOWER(TRIM(talle)) = LOWER($3)`,
            [t.talle, prodId, t.original_talle]
          );
        }
      }
      await client.query(
        `UPDATE producto_variantes
         SET talle = $1
         WHERE producto_id = $2
           AND LOWER(TRIM(talle)) = LOWER($1)
           AND talle <> $1`,
        [t.talle, prodId]
      );
    }
  }

  // 2. Sincronizar producto_imagenes para los colores con URL cargada
  if (!isCreate) {
    await client.query('DELETE FROM producto_imagenes WHERE producto_id = $1', [prodId]);
  }

  const colorsWithImage = colores.filter((c) => Boolean(c.imagen_url));
  const explicitPrincipalIdx = colorsWithImage.findIndex((c) => c.es_principal);
  const principalIdx = explicitPrincipalIdx >= 0 ? explicitPrincipalIdx : 0;

  let orden = 0;
  for (let idx = 0; idx < colorsWithImage.length; idx += 1) {
    const c = colorsWithImage[idx];
    const esPrincipal = idx === principalIdx;

    await client.query(
      `INSERT INTO producto_imagenes (
         producto_id, url, color, color_hex, es_principal, orden
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [prodId, c.imagen_url, c.color, c.color_hex, esPrincipal, orden]
    );
    orden += 1;
  }

  // 3. Sincronizar matriz (color × talle) en producto_variantes con stock inicial 0
  //    ON CONFLICT DO NOTHING garantiza nunca sobrescribir el stock ya cargado.
  const validPairKeys = new Set();

  for (const c of colores) {
    for (const t of talles) {
      const pairKey = `${c.color.toLowerCase()}::${t.talle.toLowerCase()}`;
      validPairKeys.add(pairKey);

      const explicit = explicitVariantMap?.get(pairKey);
      const shouldBeActive =
        explicit !== undefined
          ? Boolean(explicit.activa) && c.activa !== false && t.activa !== false
          : c.activa !== false && t.activa !== false;

      const initialStock = isCreate && explicit ? explicit.stock : 0;
      const sku = isCreate && explicit ? explicit.sku : null;

      const varInsert = await client.query(
        `INSERT INTO producto_variantes (
           producto_id, talle, color, sku, stock, activa
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [prodId, t.talle, c.color, sku, initialStock, shouldBeActive]
      );

      if (varInsert.rows.length > 0) {
        const varId = Number(varInsert.rows[0].id);
        if (initialStock > 0 && userId) {
          await client.query(
            `INSERT INTO movimientos_inventario (
               variante_id, usuario_id, tipo, cantidad,
               stock_anterior, stock_nuevo, motivo
             )
             VALUES ($1, $2, 'ENTRADA', $3, 0, $3, 'Stock inicial al dar de alta el producto')`,
            [varId, userId, initialStock]
          );
        }
      } else {
        // La variante ya existía: conservar su stock intacto y sincronizar solo visibilidad (activa)
        await client.query(
          `UPDATE producto_variantes
           SET activa = $4
           WHERE producto_id = $1
             AND LOWER(TRIM(color)) = LOWER($3)
             AND LOWER(TRIM(talle)) = LOWER($2)
             AND activa IS DISTINCT FROM $4`,
          [prodId, t.talle, c.color, shouldBeActive]
        );
      }
    }
  }

  // 4. En edición, si alguna variante histórica quedó fuera de la matriz enviada,
  //    ocultarla (activa = FALSE) sin borrarla jamás para proteger stock e historial.
  if (!isCreate) {
    const existingVars = await client.query(
      `SELECT id, color, talle, activa
       FROM producto_variantes
       WHERE producto_id = $1`,
      [prodId]
    );
    const idsToDeactivate = [];
    for (const row of existingVars.rows) {
      const key = `${String(row.color).trim().toLowerCase()}::${String(row.talle).trim().toLowerCase()}`;
      if (!validPairKeys.has(key) && row.activa) {
        idsToDeactivate.push(Number(row.id));
      }
    }
    if (idsToDeactivate.length > 0) {
      await client.query(
        `UPDATE producto_variantes
         SET activa = FALSE
         WHERE id = ANY($1::bigint[])`,
        [idsToDeactivate]
      );
    }
  }
}

/**
 * Obtiene categorías y productos activos para la tienda pública (sin exponer costos).
 * Filtra tanto productos ocultos (p.activo = FALSE) como categorías ocultas (c.activa = FALSE).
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
      `SELECT p.id, p.categoria_id, p.codigo, p.nombre, p.slug, p.descripcion, p.destacados,
              p.nota_precio, p.min_mayorista, p.tabla_medidas_url,
              p.precio_minorista, p.precio_mayorista, p.activo, p.created_at, p.updated_at
       FROM productos p
       JOIN categorias c ON c.id = p.categoria_id
       WHERE p.activo = TRUE AND c.activa = TRUE
       ORDER BY p.id ASC`
    ),
    pool.query(
      `SELECT pi.id, pi.producto_id, pi.url, pi.public_id, pi.color, pi.color_hex,
              pi.es_principal, pi.orden
       FROM producto_imagenes pi
       JOIN productos p ON p.id = pi.producto_id
       JOIN categorias c ON c.id = p.categoria_id
       WHERE p.activo = TRUE AND c.activa = TRUE
       ORDER BY pi.producto_id ASC, pi.orden ASC, pi.id ASC`
    ),
    pool.query(
      `SELECT pv.id, pv.producto_id, pv.talle, pv.color, pv.sku, pv.stock, pv.activa
       FROM producto_variantes pv
       JOIN productos p ON p.id = pv.producto_id
       JOIN categorias c ON c.id = p.categoria_id
       WHERE p.activo = TRUE AND c.activa = TRUE AND pv.activa = TRUE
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
 * Crea una nueva categoría de catálogo con slug único autogenerado.
 */
export async function createCategory(data) {
  const nombre = String(data?.nombre || '').trim();
  if (!nombre) {
    throw new AppError('El nombre de la categoría es obligatorio.', 400);
  }
  if (nombre.length > 80) {
    throw new AppError('El nombre de la categoría no puede superar los 80 caracteres.', 400);
  }

  const activa = typeof data?.activa === 'boolean' ? data.activa : true;
  const baseSlug = slugify(nombre) || `categoria-${Date.now()}`;

  const dupCheck = await pool.query(
    'SELECT 1 FROM categorias WHERE LOWER(TRIM(nombre)) = LOWER($1) LIMIT 1',
    [nombre]
  );
  if (dupCheck.rows.length > 0) {
    throw new AppError('Ya existe una categoría con ese nombre.', 409);
  }

  let finalSlug = baseSlug.slice(0, 90);
  const slugCheck = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM categorias WHERE slug = $1 OR slug LIKE $2',
    [finalSlug, `${finalSlug}-%`]
  );
  if (slugCheck.rows[0].cnt > 0) {
    finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
  }

  const res = await pool.query(
    `INSERT INTO categorias (nombre, slug, activa)
     VALUES ($1, $2, $3)
     RETURNING id, nombre, slug, activa`,
    [nombre, finalSlug, activa]
  );

  const row = res.rows[0];
  return {
    id: Number(row.id),
    nombre: row.nombre,
    slug: row.slug,
    activa: row.activa,
  };
}

/**
 * Actualiza nombre y/o visibilidad (activa) de una categoría existente.
 */
export async function updateCategoryById(categoryId, data) {
  const id = Number(categoryId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID de categoría inválido.', 400);
  }

  const existingRes = await pool.query(
    'SELECT id, nombre, slug, activa FROM categorias WHERE id = $1',
    [id]
  );
  const existing = existingRes.rows[0];
  if (!existing) {
    throw new AppError('Categoría no encontrada.', 404);
  }

  const nombre =
    data?.nombre !== undefined ? String(data.nombre).trim() : existing.nombre;
  if (!nombre) {
    throw new AppError('El nombre de la categoría no puede quedar vacío.', 400);
  }
  if (nombre.length > 80) {
    throw new AppError('El nombre de la categoría no puede superar los 80 caracteres.', 400);
  }

  const dupCheck = await pool.query(
    'SELECT 1 FROM categorias WHERE LOWER(TRIM(nombre)) = LOWER($1) AND id <> $2 LIMIT 1',
    [nombre, id]
  );
  if (dupCheck.rows.length > 0) {
    throw new AppError('Ya existe otra categoría con ese nombre.', 409);
  }

  const activa =
    typeof data?.activa === 'boolean' ? data.activa : existing.activa;

  const updatedRes = await pool.query(
    `UPDATE categorias
     SET nombre = $1,
         activa = $2
     WHERE id = $3
     RETURNING id, nombre, slug, activa`,
    [nombre, activa, id]
  );

  const row = updatedRes.rows[0];
  return {
    id: Number(row.id),
    nombre: row.nombre,
    slug: row.slug,
    activa: row.activa,
  };
}

/**
 * Oculta o muestra una categoría en la tienda pública (baja/alta lógica, sin eliminar).
 */
export async function toggleCategoryActiveStatus(categoryId, explicitActiva) {
  const id = Number(categoryId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID de categoría inválido.', 400);
  }

  const hasExplicit = typeof explicitActiva === 'boolean';
  const result = hasExplicit
    ? await pool.query(
        'UPDATE categorias SET activa = $2 WHERE id = $1 RETURNING id, nombre, slug, activa',
        [id, explicitActiva]
      )
    : await pool.query(
        'UPDATE categorias SET activa = NOT activa WHERE id = $1 RETURNING id, nombre, slug, activa',
        [id]
      );

  if (result.rows.length === 0) {
    throw new AppError('Categoría no encontrada.', 404);
  }

  const row = result.rows[0];
  return {
    id: Number(row.id),
    nombre: row.nombre,
    slug: row.slug,
    activa: row.activa,
  };
}

/**
 * Crea un producto con sus imágenes por color y genera automáticamente todas las
 * combinaciones (color × talle) en producto_variantes con stock inicial 0.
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

  const {
    colores,
    talles,
    explicitVariantMap,
    firstLegacyVariant,
  } = parseColorsAndSizesPayload(data);

  const precioCosto = Math.max(
    0,
    Number(data.precio_costo ?? firstLegacyVariant?.costo ?? 0) || 0
  );
  const precioMinorista = Math.max(
    0,
    Number(data.precio_minorista ?? firstLegacyVariant?.precio_normal ?? 0) || 0
  );

  const rawMayorista = data.precio_mayorista ?? firstLegacyVariant?.precio_mayorista;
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
    precioMayorista !== null ? Math.max(0, Math.trunc(Number(data.min_mayorista) || 0)) : 0;
  const tablaMedidasUrl = String(data.tabla_medidas_url || '').trim() || null;
  const activo = typeof data.activo === 'boolean' ? data.activo : true;

  const baseSlug = slugify(nombre) || `producto-${Date.now()}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let finalSlug = baseSlug.slice(0, 155);
    const slugCheck = await client.query(
      'SELECT COUNT(*)::int AS cnt FROM productos WHERE slug = $1 OR slug LIKE $2',
      [finalSlug, `${finalSlug}-%`]
    );
    if (slugCheck.rows[0].cnt > 0) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-5)}`;
    }

    const prodInsert = await client.query(
      `INSERT INTO productos (
         categoria_id, codigo, nombre, slug, descripcion, destacados,
         nota_precio, min_mayorista, tabla_medidas_url,
         precio_costo, precio_minorista, precio_mayorista, activo
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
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
        activo,
      ]
    );

    const prodId = Number(prodInsert.rows[0].id);

    await syncImagesAndStockMatrix(client, prodId, {
      colores,
      talles,
      explicitVariantMap,
      userId,
      isCreate: true,
    });

    await client.query('COMMIT');

    return await fetchHydratedAdminProductById(prodId);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Actualiza datos, tags, precios, visibilidad y (opcionalmente) colores, fotos y talles
 * de una prenda existente, generando automáticamente en producto_variantes las
 * combinaciones faltantes (color × talle) con stock 0 sin pisar el stock existente.
 */
export async function updateProductById(productId, data) {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID de producto inválido.', 400);
  }

  const hasVariantSync =
    Array.isArray(data.colores) ||
    Array.isArray(data.talles) ||
    Array.isArray(data.variantes);

  const parsedMatrix = hasVariantSync ? parseColorsAndSizesPayload(data) : null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query(
      'SELECT * FROM productos WHERE id = $1 FOR UPDATE',
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new AppError('Producto no encontrado.', 404);
    }

    const nombre =
      data.nombre !== undefined ? String(data.nombre).trim() : existing.nombre;
    if (!nombre) {
      throw new AppError('El nombre del producto no puede quedar vacío.', 400);
    }

    const categoriaId =
      data.categoria_id !== undefined
        ? Number(data.categoria_id)
        : Number(existing.categoria_id);
    if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
      throw new AppError('Debés seleccionar una categoría válida.', 400);
    }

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

    let precioMayorista =
      existing.precio_mayorista !== null ? Number(existing.precio_mayorista) : null;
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
      throw new AppError(
        'El precio mayorista no puede superar al precio minorista.',
        400
      );
    }

    const minMayorista =
      precioMayorista === null
        ? 0
        : data.min_mayorista !== undefined
        ? Math.max(0, Math.trunc(Number(data.min_mayorista) || 0))
        : Number(existing.min_mayorista);

    const activo =
      typeof data.activo === 'boolean' ? data.activo : existing.activo;

    await client.query(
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
           precio_mayorista = $11,
           activo = $12
       WHERE id = $13`,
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
        activo,
        id,
      ]
    );

    if (parsedMatrix) {
      await syncImagesAndStockMatrix(client, id, {
        colores: parsedMatrix.colores,
        talles: parsedMatrix.talles,
        explicitVariantMap: parsedMatrix.explicitVariantMap,
        isCreate: false,
      });
    }

    await client.query('COMMIT');

    return await fetchHydratedAdminProductById(id);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
