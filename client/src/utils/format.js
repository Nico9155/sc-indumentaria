export function formatARS(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(isoString) {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getWhatsAppUrl({ producto, color, talle, precio, esPorPedido }) {
  const phone = '5493454137295';
  const header = esPorPedido
    ? 'Hola SC Indumentaria! Quiero consultar/encargar POR PEDIDO:'
    : 'Hola SC Indumentaria! Quiero comprar (en stock):';
  const message = `${header}\n• Producto: ${producto}\n• Color: ${color}\n• Talle: ${talle}\n• Precio publicado: ${formatARS(precio)}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
