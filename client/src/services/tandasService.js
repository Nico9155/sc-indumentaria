// Capa de persistencia para Tandas de Pedido al Proveedor.
// Encapsulada para reemplazar fácilmente localStorage por llamadas a Supabase en el futuro.

const TANDAS_STORAGE_KEY = 'sc_indumentaria_tandas_v1';

export const TANDA_ESTADOS = ['Abierta', 'Pedida al proveedor', 'Recibida'];

export function formatShortDate(date = new Date()) {
  const d = new Date(date);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function loadTandas() {
  try {
    const raw = localStorage.getItem(TANDAS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTandas(tandas) {
  localStorage.setItem(TANDAS_STORAGE_KEY, JSON.stringify(tandas));
}

export function clearTandas() {
  localStorage.setItem(TANDAS_STORAGE_KEY, JSON.stringify([]));
}

export function buildNewTanda(existingTandas = [], customName = '') {
  const nextNumber = existingTandas.length + 1;
  const now = new Date().toISOString();
  return {
    id: Date.now(),
    nombre: customName.trim() || `Tanda #${nextNumber} - ${formatShortDate(now)}`,
    fechaCreacion: now,
    estado: 'Abierta',
    archivada: false,
    pedidosClientes: [],
  };
}

// Agrupa todos los ítems de una tanda por Producto + Color + Talle
export function groupTandaItemsForSupplier(tanda) {
  if (!tanda || !Array.isArray(tanda.pedidosClientes)) return [];
  const map = new Map();

  tanda.pedidosClientes.forEach((pedido) => {
    (pedido.items || []).forEach((item) => {
      const key = `${item.productoId}||${item.color}||${item.talle}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          productoId: item.productoId,
          nombreProducto: item.nombreProducto,
          color: item.color,
          talle: item.talle,
          cantidad: 0,
          costoUnitario: Number(item.costoUnitario) || 0,
          subtotalCosto: 0,
        });
      }
      const entry = map.get(key);
      const qty = Number(item.cantidad) || 0;
      entry.cantidad += qty;
      entry.subtotalCosto = entry.cantidad * entry.costoUnitario;
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const byName = a.nombreProducto.localeCompare(b.nombreProducto);
    if (byName !== 0) return byName;
    const byColor = a.color.localeCompare(b.color);
    if (byColor !== 0) return byColor;
    return String(a.talle).localeCompare(String(b.talle), 'es', {
      numeric: true,
    });
  });
}

export function buildSupplierWhatsAppText(tanda, groupedItems) {
  const totalUnidades = groupedItems.reduce((sum, it) => sum + it.cantidad, 0);
  const lines = [
    `Pedido SC Indumentaria - ${tanda.nombre}`,
    ...groupedItems.map(
      (it) =>
        `- ${it.nombreProducto} | ${it.color} | Talle ${it.talle} x ${it.cantidad}`
    ),
    `Total unidades: ${totalUnidades}`,
  ];
  return lines.join('\n');
}
