// Agrupa las variantes de un producto por color para facilitar la navegación en el catálogo y modal.
export function getProductColors(producto) {
  const map = new Map();
  for (const v of producto.variantes) {
    if (!map.has(v.color)) {
      map.set(v.color, {
        color: v.color,
        hex: v.color_hex || '#1E293B',
        imagen_url: v.imagen_url,
        variantes: [],
      });
    }
    map.get(v.color).variantes.push(v);
  }
  return Array.from(map.values());
}

export function getAvailableSizesForColor(colorGroup) {
  if (!colorGroup) return [];
  return colorGroup.variantes.filter((v) => v.stock > 0).map((v) => v.talle);
}

export function getProductPricing(producto) {
  if (!producto.variantes || producto.variantes.length === 0) {
    return { precio_normal: 0, precio_mayorista: 0, tiene_mayorista: false };
  }
  const first = producto.variantes[0];
  const precio_normal = first.precio_normal;
  const precio_mayorista = first.precio_mayorista;
  const tiene_mayorista =
    precio_mayorista > 0 && precio_mayorista < precio_normal;
  return { precio_normal, precio_mayorista, tiene_mayorista };
}

export function getTotalStock(producto) {
  return producto.variantes.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
}
