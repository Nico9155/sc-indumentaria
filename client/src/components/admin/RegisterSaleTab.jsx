import { useState, useMemo, useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Trash2,
  CheckCircle2,
  Banknote,
  ArrowRightLeft,
  CreditCard,
  Smartphone,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';

function getPaymentIcon(nombre) {
  const lower = String(nombre || '').toLowerCase();
  if (lower.includes('efectivo')) return Banknote;
  if (lower.includes('mercado')) return Smartphone;
  if (lower.includes('tarjeta') || lower.includes('débito') || lower.includes('crédito')) {
    return CreditCard;
  }
  return ArrowRightLeft;
}

export default function RegisterSaleTab({ onSaleCompleted }) {
  const { productos, mediosPago, registerSale } = useStore();
  const activeProducts = useMemo(
    () =>
      productos
        .filter((p) => p.activo)
        .map((p) => ({
          ...p,
          variantes: p.variantes.filter(
            (v) => v.activa !== false || Number(v.stock) > 0
          ),
        }))
        .filter((p) => p.variantes.length > 0),
    [productos]
  );

  const [selectedProdId, setSelectedProdId] = useState(
    activeProducts[0]?.id || ''
  );
  const selectedProduct = useMemo(
    () =>
      activeProducts.find((p) => p.id === Number(selectedProdId)) ||
      activeProducts[0],
    [activeProducts, selectedProdId]
  );

  const colors = useMemo(
    () => (selectedProduct ? getProductColors(selectedProduct) : []),
    [selectedProduct]
  );

  const [selectedColorName, setSelectedColorName] = useState('');
  const activeColor =
    colors.find((c) => c.color === selectedColorName) || colors[0];

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const activeVariant =
    activeColor?.variantes.find((v) => v.id === Number(selectedVariantId)) ||
    activeColor?.variantes[0];

  const [cantidad, setCantidad] = useState(1);
  const [tipoPrecio, setTipoPrecio] = useState('Normal'); // Normal | Mayorista | Personalizado
  const [precioPersonalizado, setPrecioPersonalizado] = useState(0);

  const [ticketItems, setTicketItems] = useState([]);
  const [medioPago, setMedioPago] = useState(
    mediosPago[0]?.nombre || 'Efectivo'
  );
  const [clienteNota, setClienteNota] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Sincronizar medio de pago inicial cuando cargan de la API
  useEffect(() => {
    if (
      mediosPago.length > 0 &&
      !mediosPago.some((mp) => mp.nombre === medioPago)
    ) {
      setMedioPago(mediosPago[0].nombre);
    }
  }, [mediosPago, medioPago]);

  // Sincronizar color cuando cambia el producto
  useEffect(() => {
    if (colors.length > 0 && !colors.some((c) => c.color === selectedColorName)) {
      setSelectedColorName(colors[0].color);
    }
  }, [colors, selectedColorName]);

  // Sincronizar variante cuando cambia el color
  useEffect(() => {
    if (activeColor?.variantes.length > 0) {
      const exists = activeColor.variantes.some(
        (v) => v.id === Number(selectedVariantId)
      );
      if (!exists) {
        const firstWithStock =
          activeColor.variantes.find((v) => v.stock > 0) ||
          activeColor.variantes[0];
        setSelectedVariantId(firstWithStock.id);
      }
    }
  }, [activeColor, selectedVariantId]);

  const hasWholesale = Boolean(
    activeVariant && activeVariant.precio_mayorista > 0
  );

  // Si la prenda no tiene mayorista (ej. Guantes), volver a tarifa Normal
  useEffect(() => {
    if (!hasWholesale && tipoPrecio === 'Mayorista') {
      setTipoPrecio('Normal');
    }
  }, [hasWholesale, tipoPrecio]);

  // Actualizar precio personalizado sugerido al cambiar de variante
  useEffect(() => {
    if (activeVariant) {
      setPrecioPersonalizado(activeVariant.precio_normal);
    }
  }, [activeVariant?.id]);

  // Stock disponible real descontando lo ya agregado al ticket
  const qtyInTicketForVariant = ticketItems
    .filter((it) => it.variante_id === activeVariant?.id)
    .reduce((sum, it) => sum + it.cantidad, 0);

  const remainingStock = activeVariant
    ? Math.max(0, activeVariant.stock - qtyInTicketForVariant)
    : 0;

  const computedUnitPrice = useMemo(() => {
    if (!activeVariant) return 0;
    if (tipoPrecio === 'Normal') return activeVariant.precio_normal;
    if (tipoPrecio === 'Mayorista') return activeVariant.precio_mayorista;
    return Math.max(0, Number(precioPersonalizado) || 0);
  }, [activeVariant, tipoPrecio, precioPersonalizado]);

  const handleAddToTicket = (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedProduct || !activeVariant) return;
    const qty = Math.max(1, Number(cantidad) || 1);
    if (qty > remainingStock) {
      setFeedback({
        type: 'error',
        text: `Stock insuficiente. Solo quedan ${remainingStock} u. disponibles.`,
      });
      return;
    }

    setTicketItems((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        producto_id: selectedProduct.id,
        producto_nombre: selectedProduct.nombre,
        variante_id: activeVariant.id,
        color: activeVariant.color,
        talle: activeVariant.talle,
        cantidad: qty,
        tipo_precio: tipoPrecio,
        precio_unitario: computedUnitPrice,
        costo_unitario: activeVariant.costo || 0,
      },
    ]);
    setCantidad(1);
  };

  const handleRemoveItem = (uid) => {
    setTicketItems((prev) => prev.filter((it) => it.uid !== uid));
  };

  const ticketTotal = ticketItems.reduce(
    (sum, it) => sum + it.precio_unitario * it.cantidad,
    0
  );
  const ticketCost = ticketItems.reduce(
    (sum, it) => sum + it.costo_unitario * it.cantidad,
    0
  );
  const ticketProfit = ticketTotal - ticketCost;

  const handleConfirmSale = async () => {
    if (ticketItems.length === 0 || submitting) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await registerSale({
        items: ticketItems,
        medio_pago: medioPago,
        cliente_nota: clienteNota,
      });
      if (res.ok) {
        const finalTotal = res.venta?.total ?? ticketTotal;
        setTicketItems([]);
        setClienteNota('');
        setFeedback({
          type: 'success',
          text: `Venta #${res.venta?.id || ''} registrada por ${formatARS(finalTotal)} (${medioPago}). El stock se descontó automáticamente.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'No se pudo registrar la venta.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#111827] sm:text-lg">
          Registrar Venta
        </h2>
        <p className="text-xs text-slate-500">
          Armá el ticket con una o más prendas. Al confirmar se descuenta el stock
          en la base de datos y se suma a Caja.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-[#1E293B]/20 bg-white text-[#111827]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 text-[#1E293B]" />
            )}
            {feedback.text}
          </span>
          {feedback.type === 'success' && onSaleCompleted && (
            <button
              type="button"
              onClick={onSaleCompleted}
              className="font-bold text-[#1E293B] underline hover:text-[#111827]"
            >
              Ver en Caja e Historial
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Selector de prenda */}
        <form
          onSubmit={handleAddToTicket}
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            1. Seleccionar Prenda
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Producto
              </label>
              <select
                value={selectedProduct?.id || ''}
                onChange={(e) => setSelectedProdId(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} {p.codigo ? `(${p.codigo})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Color
              </label>
              <select
                value={activeColor?.color || ''}
                onChange={(e) => setSelectedColorName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
              >
                {colors.map((c) => (
                  <option key={c.color} value={c.color}>
                    {c.color}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Talle{' '}
                <span className="font-normal text-slate-500">
                  (disp: {remainingStock} u.)
                </span>
              </label>
              <select
                value={activeVariant?.id || ''}
                onChange={(e) => setSelectedVariantId(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
              >
                {activeColor?.variantes.map((v) => (
                  <option key={v.id} value={v.id}>
                    Talle {v.talle} — Stock: {v.stock}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tipo de precio */}
          <div className="border-t border-slate-100 pt-3">
            <label className="block text-xs font-semibold text-slate-700">
              Tipo de precio
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                {
                  key: 'Normal',
                  sub: formatARS(activeVariant?.precio_normal || 0),
                  disabled: false,
                },
                {
                  key: 'Mayorista',
                  sub: hasWholesale
                    ? formatARS(activeVariant?.precio_mayorista || 0)
                    : 'No aplica',
                  disabled: !hasWholesale,
                },
                {
                  key: 'Personalizado',
                  sub: 'Editable',
                  disabled: false,
                },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setTipoPrecio(opt.key)}
                  className={`rounded-md border px-2.5 py-2 text-left transition ${
                    opt.disabled
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : tipoPrecio === opt.key
                      ? 'border-[#1E293B] bg-[#1E293B] text-white'
                      : 'border-slate-300 bg-white text-[#111827] hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-xs font-bold">{opt.key}</span>
                  <span
                    className={`block text-[11px] ${
                      opt.disabled
                        ? 'text-slate-400'
                        : tipoPrecio === opt.key
                        ? 'text-slate-200'
                        : 'text-slate-500'
                    }`}
                  >
                    {opt.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Cantidad
              </label>
              <input
                type="number"
                min="1"
                max={Math.max(1, remainingStock)}
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-[#1E293B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Precio unitario ($)
              </label>
              <input
                type="number"
                min="0"
                disabled={tipoPrecio !== 'Personalizado'}
                value={computedUnitPrice}
                onChange={(e) => setPrecioPersonalizado(e.target.value)}
                className={`mt-1 w-full rounded-md border px-3 py-2 text-sm font-semibold focus:border-[#1E293B] focus:outline-none ${
                  tipoPrecio === 'Personalizado'
                    ? 'border-[#1E293B] bg-white text-[#111827]'
                    : 'border-slate-200 bg-[#F5F5F5] text-slate-600'
                }`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={remainingStock <= 0}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E293B] px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-[#111827] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus className="h-4 w-4" />
            {remainingStock > 0
              ? `Agregar al ticket (${formatARS(
                  computedUnitPrice * (Number(cantidad) || 1)
                )})`
              : 'Sin stock disponible'}
          </button>
        </form>

        {/* Ticket actual */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <ShoppingBag className="h-4 w-4 text-[#1E293B]" />
                2. Ticket de Venta
              </h3>
              <span className="text-xs font-medium text-slate-500">
                {ticketItems.reduce((acc, it) => acc + it.cantidad, 0)} u.
              </span>
            </div>

            {ticketItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Agregá prendas desde el panel izquierdo para armar el ticket.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 py-2">
                {ticketItems.map((it) => (
                  <li
                    key={it.uid}
                    className="flex items-start justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111827]">
                        {it.producto_nombre}
                      </p>
                      <p className="text-slate-500">
                        {it.color} · Talle {it.talle} · {it.cantidad} ×{' '}
                        {formatARS(it.precio_unitario)}{' '}
                        <span className="rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {it.tipo_precio}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#111827]">
                        {formatARS(it.precio_unitario * it.cantidad)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(it.uid)}
                        aria-label="Quitar ítem"
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Cierre del ticket */}
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Medio de pago
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {mediosPago.map((mp) => {
                  const Icon = getPaymentIcon(mp.nombre);
                  return (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => setMedioPago(mp.nombre)}
                      className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition ${
                        medioPago === mp.nombre
                          ? 'border-[#1E293B] bg-[#1E293B] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{mp.nombre}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nota / Cliente (opcional)
              </label>
              <input
                type="text"
                value={clienteNota}
                onChange={(e) => setClienteNota(e.target.value)}
                placeholder="Ej. Venta mostrador, Cliente Juan..."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1E293B] focus:outline-none"
              />
            </div>

            <div className="rounded-md bg-[#F5F5F5] p-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Costo mercadería</span>
                <span>{formatARS(ticketCost)}</span>
              </div>
              <div className="mt-1 flex justify-between text-slate-600">
                <span>Ganancia estimada</span>
                <span className="font-semibold text-[#1E293B]">
                  {formatARS(ticketProfit)}
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between border-t border-slate-200 pt-2">
                <span className="font-bold uppercase text-[#111827]">Total</span>
                <span className="text-xl font-extrabold text-[#111827]">
                  {formatARS(ticketTotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={ticketItems.length === 0 || submitting}
              onClick={handleConfirmSale}
              className="w-full rounded-md bg-[#111827] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {submitting
                ? 'Registrando venta...'
                : 'Confirmar Venta y Descontar Stock'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
