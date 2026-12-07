import { useState, useMemo } from 'react';
import {
  Wallet,
  TrendingUp,
  Receipt,
  ChevronDown,
  ChevronUp,
  History,
  Ban,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS, formatDateTime } from '../../utils/format';

export default function CashHistoryTab() {
  const { ventas, movimientosStock, mediosPago, voidSale } = useStore();
  const [subTab, setSubTab] = useState('ventas'); // 'ventas' | 'movimientos'
  const [paymentFilter, setPaymentFilter] = useState('Todos');
  const [movementFilter, setMovementFilter] = useState('Todos');
  const [expandedSaleId, setExpandedSaleId] = useState(ventas[0]?.id || null);
  const [confirmVoidId, setConfirmVoidId] = useState(null);
  const [voidingId, setVoidingId] = useState(null);
  const [voidError, setVoidError] = useState('');

  const metrics = useMemo(() => {
    let totalRecaudado = 0;
    let totalCostos = 0;
    let gananciaNeta = 0;
    let ventasCompletadas = 0;
    const porMedio = new Map();

    mediosPago.forEach((mp) => {
      porMedio.set(mp.nombre, 0);
    });

    ventas.forEach((v) => {
      if (v.estado === 'ANULADA') return;
      ventasCompletadas += 1;
      totalRecaudado += v.total;
      totalCostos += v.costo_total;
      gananciaNeta += v.ganancia_neta;
      porMedio.set(v.medio_pago, (porMedio.get(v.medio_pago) || 0) + v.total);
    });

    const margenPct =
      totalRecaudado > 0 ? Math.round((gananciaNeta / totalRecaudado) * 100) : 0;

    return {
      ventasCompletadas,
      totalRecaudado,
      totalCostos,
      gananciaNeta,
      margenPct,
      porMedio: Array.from(porMedio.entries()),
    };
  }, [ventas, mediosPago]);

  const paymentOptions = useMemo(
    () => ['Todos', ...mediosPago.map((mp) => mp.nombre)],
    [mediosPago]
  );

  const filteredVentas = useMemo(() => {
    if (paymentFilter === 'Todos') return ventas;
    return ventas.filter((v) => v.medio_pago === paymentFilter);
  }, [ventas, paymentFilter]);

  const filteredMovements = useMemo(() => {
    if (movementFilter === 'Todos') return movimientosStock;
    return movimientosStock.filter((m) => m.tipo === movementFilter);
  }, [movimientosStock, movementFilter]);

  const handleVoidSale = async (ventaId) => {
    if (confirmVoidId !== ventaId) {
      setConfirmVoidId(ventaId);
      setTimeout(() => {
        setConfirmVoidId((prev) => (prev === ventaId ? null : prev));
      }, 4500);
      return;
    }

    setVoidError('');
    setVoidingId(ventaId);
    try {
      const res = await voidSale(ventaId, 'Anulada desde panel de Caja');
      if (!res.ok) {
        setVoidError(res.error || 'No se pudo anular la venta.');
      }
      setConfirmVoidId(null);
    } finally {
      setVoidingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[#111827] sm:text-lg">
          Caja e Historial
        </h2>
        <p className="text-xs text-slate-500">
          Resumen acumulado de ingresos por medio de pago, costos históricos,
          ganancia neta y auditoría de stock.
        </p>
      </div>

      {voidError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {voidError}
        </div>
      )}

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Total Recaudado</span>
            <Wallet className="h-4 w-4 text-[#1E293B]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827]">
            {formatARS(metrics.totalRecaudado)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {metrics.ventasCompletadas}{' '}
            {metrics.ventasCompletadas === 1
              ? 'venta activa'
              : 'ventas activas'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Desglose por Pago</span>
            <Receipt className="h-4 w-4 text-[#1E293B]" />
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {metrics.porMedio.map(([nombre, monto]) => (
              <div key={nombre} className="flex items-center justify-between gap-2">
                <span className="truncate text-slate-600">{nombre}</span>
                <span className="shrink-0 font-bold text-[#111827]">
                  {formatARS(monto)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Costos Acumulados</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-700">
            {formatARS(metrics.totalCostos)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Costo histórico de mercadería vendida
          </p>
        </div>

        <div className="rounded-lg border border-[#1E293B] bg-[#1E293B] p-4 text-white">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-300">
            <span>Ganancia Neta</span>
            <TrendingUp className="h-4 w-4 text-white" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">
            {formatARS(metrics.gananciaNeta)}
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            Margen promedio: {metrics.margenPct}%
          </p>
        </div>
      </div>

      {/* Selector de sub-sección: Historial de Ventas / Movimientos de Stock */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setSubTab('ventas')}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-xs font-bold uppercase tracking-wider transition ${
                subTab === 'ventas'
                  ? 'border-[#1E293B] text-[#111827]'
                  : 'border-transparent text-slate-500 hover:text-[#111827]'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Historial de Ventas ({ventas.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('movimientos')}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-xs font-bold uppercase tracking-wider transition ${
                subTab === 'movimientos'
                  ? 'border-[#1E293B] text-[#111827]'
                  : 'border-transparent text-slate-500 hover:text-[#111827]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Movimientos de Stock ({movimientosStock.length})
            </button>
          </div>

          <div className="pb-2.5">
            {subTab === 'ventas' ? (
              <div className="flex flex-wrap gap-1.5">
                {paymentOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPaymentFilter(opt)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                      paymentFilter === opt
                        ? 'bg-[#1E293B] text-white'
                        : 'bg-[#F5F5F5] text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {['Todos', 'Ajuste manual', 'Venta', 'Anulación venta'].map(
                  (opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMovementFilter(opt)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                        movementFilter === opt
                          ? 'bg-[#1E293B] text-white'
                          : 'bg-[#F5F5F5] text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Contenido Sub-tab: Historial de Ventas */}
        {subTab === 'ventas' &&
          (filteredVentas.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No hay ventas registradas para este filtro.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredVentas.map((venta) => {
                const isExpanded = expandedSaleId === venta.id;
                const isAnulada = venta.estado === 'ANULADA';
                return (
                  <div
                    key={venta.id}
                    className={`p-4 ${isAnulada ? 'bg-slate-50/70 opacity-75' : ''}`}
                  >
                    <div
                      onClick={() =>
                        setExpandedSaleId(isExpanded ? null : venta.id)
                      }
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#111827]">
                            Venta #{venta.id}
                          </span>
                          <span className="rounded-sm bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-semibold text-[#1E293B]">
                            {venta.medio_pago}
                          </span>
                          {isAnulada && (
                            <span className="rounded-sm bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                              Anulada
                            </span>
                          )}
                          <span className="text-xs text-slate-500">
                            {formatDateTime(venta.fecha)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {venta.cliente_nota} · {venta.detalle_ventas.length}{' '}
                          {venta.detalle_ventas.length === 1 ? 'ítem' : 'ítems'}
                          {venta.usuario_nombre
                            ? ` · Registró: ${venta.usuario_nombre}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p
                            className={`text-sm font-extrabold ${
                              isAnulada
                                ? 'text-slate-400 line-through'
                                : 'text-[#111827]'
                            }`}
                          >
                            {formatARS(venta.total)}
                          </p>
                          {!isAnulada && (
                            <p className="text-[11px] font-medium text-slate-500">
                              Ganancia: {formatARS(venta.ganancia_neta)}
                            </p>
                          )}
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 space-y-2.5">
                        <div className="overflow-x-auto rounded-md border border-slate-200 bg-[#F5F5F5]/70">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                              <tr>
                                <th className="px-3 py-2">Prenda</th>
                                <th className="px-3 py-2">Variante</th>
                                <th className="px-3 py-2">Tarifa</th>
                                <th className="px-3 py-2 text-right">Cant.</th>
                                <th className="px-3 py-2 text-right">Unit.</th>
                                <th className="px-3 py-2 text-right">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                              {venta.detalle_ventas.map((d) => (
                                <tr key={d.id}>
                                  <td className="px-3 py-2 font-semibold text-[#111827]">
                                    {d.producto_nombre}
                                  </td>
                                  <td className="px-3 py-2 text-slate-600">
                                    {d.color} · Talle {d.talle}
                                  </td>
                                  <td className="px-3 py-2">
                                    <span className="rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                      {d.tipo_precio}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-right font-medium">
                                    {d.cantidad}
                                  </td>
                                  <td className="px-3 py-2 text-right text-slate-600">
                                    {formatARS(d.precio_unitario)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-bold text-[#111827]">
                                    {formatARS(d.subtotal)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {!isAnulada && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={voidingId === venta.id}
                              onClick={() => handleVoidSale(venta.id)}
                              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                                confirmVoidId === venta.id
                                  ? 'border-red-600 bg-red-600 text-white'
                                  : 'border-red-200 bg-white text-red-600 hover:bg-red-50'
                              }`}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              {voidingId === venta.id
                                ? 'Anulando y devolviendo stock...'
                                : confirmVoidId === venta.id
                                ? 'Tocá de nuevo para confirmar anulación'
                                : 'Anular venta y devolver stock'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

        {/* Contenido Sub-tab: Historial de Movimientos de Stock */}
        {subTab === 'movimientos' &&
          (filteredMovements.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No hay movimientos de stock registrados para este filtro.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F5F5F5] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Fecha y Hora</th>
                    <th className="px-3 py-2.5">Producto · Variante</th>
                    <th className="px-3 py-2.5">Tipo</th>
                    <th className="px-3 py-2.5 text-right">Diferencia</th>
                    <th className="px-4 py-2.5 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredMovements.map((m) => {
                    const isPositive = m.diferencia > 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateTime(m.fecha)}
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-semibold text-[#111827]">
                            {m.producto_nombre}
                          </span>
                          <span className="ml-1.5 text-slate-500">
                            · {m.color} · Talle {m.talle}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-sm px-2 py-0.5 text-[11px] font-semibold ${
                              m.tipo === 'Venta'
                                ? 'bg-[#1E293B] text-white'
                                : m.tipo === 'Anulación venta'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#F5F5F5] text-[#1E293B]'
                            }`}
                          >
                            {m.tipo}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold">
                          <span
                            className={
                              isPositive ? 'text-emerald-700' : 'text-red-600'
                            }
                          >
                            {isPositive ? `+${m.diferencia}` : m.diferencia}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-700">
                          <span className="text-slate-400">
                            {m.stock_anterior}
                          </span>
                          <span className="mx-1.5 text-slate-400">→</span>
                          <span className="font-bold text-[#111827]">
                            {m.stock_nuevo}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </div>
  );
}
