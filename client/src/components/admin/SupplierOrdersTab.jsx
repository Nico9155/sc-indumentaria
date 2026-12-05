import { useState, useMemo, useEffect } from 'react';
import {
  ClipboardList,
  Plus,
  Trash2,
  Copy,
  Check,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS, formatDateTime } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';

const ORDER_STATUSES = [
  'Pendiente',
  'Pedido al proveedor',
  'Recibido/Entregado',
];

export default function SupplierOrdersTab() {
  const {
    productos,
    pedidosProveedor,
    addSupplierOrder,
    updateSupplierOrderStatus,
    deleteSupplierOrder,
  } = useStore();

  const activeProducts = useMemo(
    () => productos.filter((p) => p.activo),
    [productos]
  );

  // Estado del formulario
  const [clienteNombre, setClienteNombre] = useState('');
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
  const [estado, setEstado] = useState('Pendiente');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (colors.length > 0 && !colors.some((c) => c.color === selectedColorName)) {
      setSelectedColorName(colors[0].color);
    }
  }, [colors, selectedColorName]);

  useEffect(() => {
    if (activeColor?.variantes.length > 0) {
      const exists = activeColor.variantes.some(
        (v) => v.id === Number(selectedVariantId)
      );
      if (!exists) {
        setSelectedVariantId(activeColor.variantes[0].id);
      }
    }
  }, [activeColor, selectedVariantId]);

  const previewCostUnit = activeVariant?.costo || 0;
  const previewSubtotal = previewCostUnit * Math.max(1, Number(cantidad) || 1);

  const handleAddOrder = (e) => {
    e.preventDefault();
    if (!clienteNombre.trim() || !selectedProduct || !activeVariant) return;

    addSupplierOrder({
      cliente_nombre: clienteNombre,
      producto_id: selectedProduct.id,
      producto_nombre: selectedProduct.nombre,
      variante_id: activeVariant.id,
      color: activeVariant.color,
      talle: activeVariant.talle,
      cantidad: Number(cantidad) || 1,
      costo_unitario: activeVariant.costo,
      estado,
    });

    setClienteNombre('');
    setCantidad(1);
    setEstado('Pendiente');
  };

  // Resumen agrupado de pedidos Pendientes por Producto + Color + Talle
  const pendingSummary = useMemo(() => {
    const map = new Map();
    pedidosProveedor
      .filter((o) => o.estado === 'Pendiente')
      .forEach((o) => {
        const key = `${o.producto_nombre}||${o.color}||${o.talle}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            producto_nombre: o.producto_nombre,
            color: o.color,
            talle: o.talle,
            cantidad: 0,
            costo_unitario: o.costo_unitario,
            subtotal_costo: 0,
          });
        }
        const entry = map.get(key);
        entry.cantidad += o.cantidad;
        entry.subtotal_costo += o.subtotal_costo;
      });
    return Array.from(map.values()).sort((a, b) =>
      a.producto_nombre.localeCompare(b.producto_nombre)
    );
  }, [pedidosProveedor]);

  const totalPendingUnits = pendingSummary.reduce(
    (sum, item) => sum + item.cantidad,
    0
  );
  const totalPendingCost = pendingSummary.reduce(
    (sum, item) => sum + item.subtotal_costo,
    0
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'Todos') return pedidosProveedor;
    return pedidosProveedor.filter((o) => o.estado === statusFilter);
  }, [pedidosProveedor, statusFilter]);

  const handleCopyForSupplier = async () => {
    if (pendingSummary.length === 0) return;

    const lines = [
      'Hola! Te paso el pedido de SC Indumentaria:',
      '',
      ...pendingSummary.map(
        (item) =>
          `• ${item.cantidad}x ${item.producto_nombre} — Color: ${item.color} — Talle: ${item.talle}`
      ),
      '',
      `Total prendas/cajas: ${totalPendingUnits}`,
    ];

    const text = lines.join('\n');

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const getStatusBadgeStyle = (st) => {
    if (st === 'Pendiente') return 'bg-amber-100 text-amber-800 border-amber-200';
    if (st === 'Pedido al proveedor')
      return 'bg-sky-100 text-sky-800 border-sky-200';
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[#111827] sm:text-lg">
          Pedidos al Proveedor
        </h2>
        <p className="text-xs text-slate-500">
          Registrá los encargos de clientes, controlá su estado y copiá el
          resumen agrupado listo para enviar al proveedor por WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Formulario nuevo pedido */}
        <form
          onSubmit={handleAddOrder}
          className="space-y-3.5 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-6"
        >
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <ClipboardList className="h-4 w-4 text-[#1E293B]" />
            Cargar Pedido de Cliente
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nombre del cliente *
            </label>
            <input
              type="text"
              required
              value={clienteNombre}
              onChange={(e) => setClienteNombre(e.target.value)}
              placeholder="Ej. Juan Pérez / Taller San Martín"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
            />
          </div>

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
                    {p.nombre}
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
                Talle
              </label>
              <select
                value={activeVariant?.id || ''}
                onChange={(e) => setSelectedVariantId(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
              >
                {activeColor?.variantes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.talle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Cantidad
              </label>
              <input
                type="number"
                min="1"
                required
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-[#1E293B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Estado inicial
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md bg-[#F5F5F5] px-3.5 py-2.5 text-xs">
            <span className="text-slate-600">
              Costo unitario: <strong>{formatARS(previewCostUnit)}</strong>
            </span>
            <span className="font-bold text-[#111827]">
              Subtotal costo: {formatARS(previewSubtotal)}
            </span>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#1E293B] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#111827]"
          >
            <Plus className="h-4 w-4" />
            Agregar Pedido
          </button>
        </form>

        {/* Resumen agrupado de pendientes para el proveedor */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <Truck className="h-4 w-4 text-[#1E293B]" />
                Resumen Agrupado (Pendientes)
              </h3>
              <button
                type="button"
                disabled={pendingSummary.length === 0}
                onClick={handleCopyForSupplier}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#1E293B] text-white hover:bg-[#111827] disabled:cursor-not-allowed disabled:bg-slate-300'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    ¡Lista copiada!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar lista para proveedor
                  </>
                )}
              </button>
            </div>

            {pendingSummary.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No hay pedidos en estado <strong>Pendiente</strong> para agrupar.
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {pendingSummary.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#111827]">
                        {item.cantidad}× {item.producto_nombre}
                      </span>
                      <p className="text-slate-500">
                        Color: {item.color} · Talle: {item.talle}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-[#1E293B]">
                      {formatARS(item.subtotal_costo)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 rounded-md bg-[#1E293B] p-3.5 text-white">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Total unidades pendientes</span>
              <span className="font-bold text-white">{totalPendingUnits} u.</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between border-t border-slate-700 pt-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-200">
                Total a pagar al proveedor
              </span>
              <span className="text-xl font-extrabold">
                {formatARS(totalPendingCost)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabla de todos los pedidos cargados */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Listado de Pedidos ({pedidosProveedor.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {['Todos', ...ORDER_STATUSES].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  statusFilter === opt
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-[#F5F5F5] text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No hay pedidos registrados para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F5F5F5] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Fecha</th>
                  <th className="px-3 py-2.5">Cliente</th>
                  <th className="px-3 py-2.5">Artículo · Variante</th>
                  <th className="px-3 py-2.5 text-right">Cant.</th>
                  <th className="px-3 py-2.5 text-right">Subtotal Costo</th>
                  <th className="px-3 py-2.5">Estado</th>
                  <th className="px-4 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {formatDateTime(order.fecha)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#111827]">
                      {order.cliente_nombre}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-semibold text-[#111827]">
                        {order.producto_nombre}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {order.color} · Talle {order.talle}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-[#111827]">
                      {order.cantidad}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-[#1E293B]">
                      {formatARS(order.subtotal_costo)}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={order.estado}
                        onChange={(e) =>
                          updateSupplierOrderStatus(order.id, e.target.value)
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold focus:outline-none ${getStatusBadgeStyle(
                          order.estado
                        )}`}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-[#111827]">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSupplierOrder(order.id)}
                        aria-label="Eliminar pedido"
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
