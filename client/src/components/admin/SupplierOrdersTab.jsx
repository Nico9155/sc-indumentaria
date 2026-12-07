import { useState, useMemo, useEffect, useRef } from 'react';
import {
  ClipboardList,
  Plus,
  Trash2,
  Copy,
  Check,
  Truck,
  Users,
  CheckCircle2,
  Clock,
  Pencil,
  Archive,
  History,
  X,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS, formatDateTime } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';
import {
  TANDA_ESTADOS,
  groupTandaItemsForSupplier,
  buildSupplierWhatsAppText,
} from '../../services/tandasService';

export default function SupplierOrdersTab() {
  const {
    productos,
    tandas,
    createTanda,
    updateTandaName,
    updateTandaStatus,
    archiveTanda,
    deleteTanda,
    saveClientOrderInTanda,
    toggleClientDelivered,
    removeClientItemFromTanda,
    removeClientOrderFromTanda,
  } = useStore();

  const activeProducts = useMemo(
    () => productos.filter((p) => p.activo),
    [productos]
  );

  // Tanda abierta actual (si existe)
  const openTanda = useMemo(
    () => tandas.find((t) => t.estado === 'Abierta' && !t.archivada) || null,
    [tandas]
  );

  // Tanda seleccionada para ver/operar
  const [selectedTandaId, setSelectedTandaId] = useState(() => {
    const firstActive =
      tandas.find((t) => t.estado === 'Abierta' && !t.archivada) ||
      tandas.find((t) => !t.archivada) ||
      tandas[0];
    return firstActive?.id || null;
  });

  // Mantener selección válida si cambian las tandas
  useEffect(() => {
    if (selectedTandaId && tandas.some((t) => t.id === selectedTandaId)) {
      return;
    }
    const fallback =
      tandas.find((t) => t.estado === 'Abierta' && !t.archivada) ||
      tandas.find((t) => !t.archivada) ||
      tandas[0] ||
      null;
    setSelectedTandaId(fallback?.id || null);
  }, [tandas, selectedTandaId]);

  const selectedTanda = useMemo(
    () => tandas.find((t) => t.id === selectedTandaId) || null,
    [tandas, selectedTandaId]
  );

  // Sub-pestaña interna de la tanda: 'proveedor' | 'clientes'
  const [innerTab, setInnerTab] = useState('proveedor');

  // Edición de nombre de tanda
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  // Copiado al portapapeles
  const [copied, setCopied] = useState(false);

  // --- Estado del formulario de carga rápida por cliente ---
  const clientInputRef = useRef(null);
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
  const [draftItems, setDraftItems] = useState([]);
  const [formFeedback, setFormFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyAction, setBusyAction] = useState(false);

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

  // Limpiar edición de nombre al cambiar de tanda
  useEffect(() => {
    setEditingName(false);
    setFormFeedback('');
    setActionError('');
  }, [selectedTandaId]);

  const runTandaAction = async (fn) => {
    setActionError('');
    setBusyAction(true);
    try {
      return await fn();
    } catch (err) {
      setActionError(err.message || 'No se pudo completar la operación en la tanda.');
      return null;
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateNewTanda = async () => {
    const created = await runTandaAction(() => createTanda());
    if (created) {
      setSelectedTandaId(created.id);
      setInnerTab('proveedor');
    }
  };

  const handleStartEditName = () => {
    if (!selectedTanda) return;
    setNameDraft(selectedTanda.nombre);
    setEditingName(true);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!selectedTanda || !nameDraft.trim()) return;
    await runTandaAction(() => updateTandaName(selectedTanda.id, nameDraft));
    setEditingName(false);
  };

  const handleAddDraftItem = (e) => {
    e.preventDefault();
    if (!selectedProduct || !activeVariant) return;
    const qty = Math.max(1, Number(cantidad) || 1);
    setFormFeedback('');

    setDraftItems((prev) => {
      const sameIdx = prev.findIndex(
        (it) =>
          it.productoId === selectedProduct.id &&
          it.color === activeVariant.color &&
          it.talle === activeVariant.talle
      );
      if (sameIdx !== -1) {
        return prev.map((it, idx) =>
          idx === sameIdx ? { ...it, cantidad: it.cantidad + qty } : it
        );
      }
      return [
        ...prev,
        {
          uid: `${Date.now()}-${Math.random()}`,
          varianteId: activeVariant.id,
          productoId: selectedProduct.id,
          nombreProducto: selectedProduct.nombre,
          color: activeVariant.color,
          talle: activeVariant.talle,
          cantidad: qty,
          costoUnitario: activeVariant.costo || 0,
        },
      ];
    });
    setCantidad(1);
  };

  const handleRemoveDraftItem = (uid) => {
    setDraftItems((prev) => prev.filter((it) => it.uid !== uid));
  };

  const handleSaveClientOrder = async () => {
    if (!selectedTanda || selectedTanda.estado !== 'Abierta' || busyAction) return;
    const cleanName = clienteNombre.trim();
    if (!cleanName || draftItems.length === 0) return;

    const ok = await runTandaAction(async () => {
      await saveClientOrderInTanda(selectedTanda.id, cleanName, draftItems);
      return true;
    });
    if (ok) {
      setFormFeedback(`Pedido guardado para ${cleanName}.`);
      setClienteNombre('');
      setDraftItems([]);
      setCantidad(1);
    }
  };

  const handlePrefillClient = (name) => {
    setClienteNombre(name);
    setFormFeedback('');
    clientInputRef.current?.focus();
    clientInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Cálculos de la tanda seleccionada (SOLO cantidades y costo al proveedor)
  const groupedItems = useMemo(
    () => groupTandaItemsForSupplier(selectedTanda),
    [selectedTanda]
  );

  const totalUnidadesTanda = useMemo(
    () => groupedItems.reduce((sum, it) => sum + it.cantidad, 0),
    [groupedItems]
  );

  const totalCostoTanda = useMemo(
    () => groupedItems.reduce((sum, it) => sum + it.subtotalCosto, 0),
    [groupedItems]
  );

  const deliveredCount = useMemo(() => {
    if (!selectedTanda) return 0;
    return selectedTanda.pedidosClientes.filter((pc) => pc.entregado).length;
  }, [selectedTanda]);

  const draftTotalUnits = draftItems.reduce((sum, it) => sum + it.cantidad, 0);
  const draftTotalCost = draftItems.reduce(
    (sum, it) => sum + it.cantidad * it.costoUnitario,
    0
  );

  const handleCopyForSupplier = async () => {
    if (!selectedTanda || groupedItems.length === 0) return;
    const text = buildSupplierWhatsAppText(selectedTanda, groupedItems);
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

  const getEstadoStyle = (estado) => {
    if (estado === 'Abierta') {
      return 'border-amber-200 bg-amber-100 text-amber-800';
    }
    if (estado === 'Pedida al proveedor') {
      return 'border-sky-200 bg-sky-100 text-sky-800';
    }
    return 'border-emerald-200 bg-emerald-100 text-emerald-800';
  };

  const isTandaEditable =
    selectedTanda &&
    selectedTanda.estado === 'Abierta' &&
    !selectedTanda.archivada;

  return (
    <div className="space-y-5">
      {/* Encabezado de sección + botón Nueva Tanda */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#111827] sm:text-lg">
            Pedidos al Proveedor (por Tandas)
          </h2>
          <p className="text-xs text-slate-500">
            Agrupá encargos de clientes en tandas para pasar un solo pedido al
            proveedor y controlar el costo total y las entregas.
          </p>
        </div>

        {!openTanda && (
          <button
            type="button"
            disabled={busyAction}
            onClick={handleCreateNewTanda}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1E293B] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-xs transition hover:bg-[#111827] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            Nueva Tanda de Pedido
          </button>
        )}
      </div>

      {actionError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {actionError}
        </div>
      )}

      {/* Estado vacío si todavía no existe ninguna tanda */}
      {!selectedTanda ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white py-14 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-[#111827]">
            Todavía no creaste ninguna tanda de pedido
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Creá tu primera tanda abierta para empezar a cargar pedidos de
            clientes y armar la lista para el proveedor.
          </p>
          <button
            type="button"
            onClick={handleCreateNewTanda}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E293B] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#111827]"
          >
            <Plus className="h-4 w-4" />
            Nueva Tanda de Pedido
          </button>
        </div>
      ) : (
        <>
          {/* Tarjeta cabecera de la Tanda seleccionada */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {editingName ? (
                    <form
                      onSubmit={handleSaveName}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="rounded-md border border-[#1E293B] px-2.5 py-1 text-sm font-bold text-[#111827] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-[#1E293B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#111827]"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingName(false)}
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <h3 className="text-base font-extrabold text-[#111827] sm:text-lg">
                        {selectedTanda.nombre}
                      </h3>
                      <button
                        type="button"
                        onClick={handleStartEditName}
                        title="Renombrar tanda"
                        className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#111827]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}

                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-bold ${getEstadoStyle(
                      selectedTanda.estado
                    )}`}
                  >
                    {selectedTanda.estado}
                  </span>

                  {selectedTanda.archivada && (
                    <span className="rounded-sm bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      Archivada
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  Creada el {formatDateTime(selectedTanda.fechaCreacion)} ·{' '}
                  <strong className="text-[#111827]">
                    {selectedTanda.pedidosClientes.length}
                  </strong>{' '}
                  {selectedTanda.pedidosClientes.length === 1
                    ? 'cliente'
                    : 'clientes'}{' '}
                  ·{' '}
                  <strong className="text-[#111827]">
                    {totalUnidadesTanda} u.
                  </strong>{' '}
                  · Costo proveedor:{' '}
                  <strong className="text-[#1E293B]">
                    {formatARS(totalCostoTanda)}
                  </strong>
                </p>
              </div>

              {/* Controles de estado de la tanda */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-slate-200 bg-[#F5F5F5] p-1">
                  {TANDA_ESTADOS.map((est) => {
                    const isCurrent = selectedTanda.estado === est;
                    return (
                      <button
                        key={est}
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          runTandaAction(() =>
                            updateTandaStatus(selectedTanda.id, est)
                          )
                        }
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                          isCurrent
                            ? 'bg-[#1E293B] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#111827]'
                        }`}
                      >
                        {est}
                      </button>
                    );
                  })}
                </div>

                {selectedTanda.estado === 'Recibida' &&
                  !selectedTanda.archivada && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        runTandaAction(() => archiveTanda(selectedTanda.id))
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archivar
                    </button>
                  )}
              </div>
            </div>
          </div>

          {/* Carga rápida por cliente (solo cuando la tanda está Abierta) */}
          {isTandaEditable && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <UserPlus className="h-4 w-4 text-[#1E293B]" />
                  Carga Rápida de Pedido por Cliente
                </h4>
                {formFeedback && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {formFeedback}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Izquierda: cliente + selector de prenda */}
                <form
                  onSubmit={handleAddDraftItem}
                  className="space-y-3 lg:col-span-7"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      1. Nombre del cliente *
                    </label>
                    <input
                      ref={clientInputRef}
                      type="text"
                      list="clientes-tanda-list"
                      value={clienteNombre}
                      onChange={(e) => setClienteNombre(e.target.value)}
                      placeholder="Ej. Juan Pérez / Taller San Martín"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
                    />
                    <datalist id="clientes-tanda-list">
                      {selectedTanda.pedidosClientes.map((pc) => (
                        <option key={pc.id} value={pc.cliente} />
                      ))}
                    </datalist>

                    {selectedTanda.pedidosClientes.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">
                          Sumar a existente:
                        </span>
                        {selectedTanda.pedidosClientes.map((pc) => (
                          <button
                            key={pc.id}
                            type="button"
                            onClick={() => setClienteNombre(pc.cliente)}
                            className="rounded bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                          >
                            {pc.cliente}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        2. Producto (costo automático)
                      </label>
                      <select
                        value={selectedProduct?.id || ''}
                        onChange={(e) =>
                          setSelectedProdId(Number(e.target.value))
                        }
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
                      >
                        {activeProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} — Costo:{' '}
                            {formatARS(p.variantes[0]?.costo || 0)}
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

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Talle
                        </label>
                        <select
                          value={activeVariant?.id || ''}
                          onChange={(e) =>
                            setSelectedVariantId(Number(e.target.value))
                          }
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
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
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm font-bold text-[#111827] focus:border-[#1E293B] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#1E293B] bg-[#F5F5F5] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1E293B] transition hover:bg-[#1E293B] hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar prenda (
                    {formatARS(
                      (activeVariant?.costo || 0) *
                        Math.max(1, Number(cantidad) || 1)
                    )}
                    )
                  </button>
                </form>

                {/* Derecha: lista temporal del cliente actual */}
                <div className="flex flex-col justify-between rounded-md border border-slate-200 bg-[#F5F5F5]/70 p-3.5 lg:col-span-5">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Prendas del cliente actual
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {draftTotalUnits} u.
                      </span>
                    </div>

                    {draftItems.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-400">
                        Agregá una o más prendas con el botón de la izquierda.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-200 py-1">
                        {draftItems.map((it) => (
                          <li
                            key={it.uid}
                            className="flex items-center justify-between gap-2 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#111827]">
                                {it.cantidad}× {it.nombreProducto}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {it.color} · Talle {it.talle} · Costo:{' '}
                                {formatARS(it.costoUnitario * it.cantidad)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftItem(it.uid)}
                              aria-label="Quitar prenda"
                              className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        Subtotal costo proveedor
                      </span>
                      <span className="font-mono text-sm font-extrabold text-[#111827]">
                        {formatARS(draftTotalCost)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={!clienteNombre.trim() || draftItems.length === 0}
                      onClick={handleSaveClientOrder}
                      className="w-full rounded-md bg-[#111827] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      Guardar pedido del cliente
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Doble vista automática dentro de la Tanda */}
          <div className="rounded-lg border border-slate-200 bg-white">
            {/* Tabs A y B */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3">
              <div className="flex gap-4 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setInnerTab('proveedor')}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 pb-3 text-xs font-bold uppercase tracking-wider transition ${
                    innerTab === 'proveedor'
                      ? 'border-[#1E293B] text-[#111827]'
                      : 'border-transparent text-slate-500 hover:text-[#111827]'
                  }`}
                >
                  <Truck className="h-4 w-4" />
                  Resumen para el Proveedor ({groupedItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInnerTab('clientes')}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 pb-3 text-xs font-bold uppercase tracking-wider transition ${
                    innerTab === 'clientes'
                      ? 'border-[#1E293B] text-[#111827]'
                      : 'border-transparent text-slate-500 hover:text-[#111827]'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  Detalle por Cliente ({selectedTanda.pedidosClientes.length})
                </button>
              </div>

              {innerTab === 'proveedor' && (
                <div className="pb-2.5">
                  <button
                    type="button"
                    disabled={groupedItems.length === 0}
                    onClick={handleCopyForSupplier}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                      copied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#1E293B] text-white hover:bg-[#111827] disabled:cursor-not-allowed disabled:bg-slate-300'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        ¡Lista copiada para WhatsApp!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar lista para proveedor
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Pestaña A: Resumen para el Proveedor (Agrupado) */}
            {innerTab === 'proveedor' && (
              <div className="p-4 sm:p-5">
                {groupedItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Todavía no hay prendas cargadas en esta tanda.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Resumen destacado arriba */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-md border border-slate-200 bg-[#F5F5F5] p-3.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Total de unidades
                        </span>
                        <p className="mt-1 text-2xl font-extrabold text-[#111827]">
                          {totalUnidadesTanda}{' '}
                          <span className="text-sm font-semibold text-slate-500">
                            {totalUnidadesTanda === 1 ? 'unidad' : 'unidades'}
                          </span>
                        </p>
                      </div>
                      <div className="rounded-md bg-[#1E293B] p-3.5 text-white">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                          Costo total a pagar al proveedor
                        </span>
                        <p className="mt-1 text-2xl font-extrabold">
                          {formatARS(totalCostoTanda)}
                        </p>
                      </div>
                    </div>

                    {/* Tabla agrupada */}
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-[#F5F5F5] text-[11px] uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">Producto</th>
                            <th className="px-3 py-2.5">Color</th>
                            <th className="px-3 py-2.5">Talle</th>
                            <th className="px-3 py-2.5 text-right">
                              Cantidad total
                            </th>
                            <th className="px-3 py-2.5 text-right">
                              Costo unit.
                            </th>
                            <th className="px-4 py-2.5 text-right">
                              Subtotal costo
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {groupedItems.map((row) => (
                            <tr key={row.key} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-semibold text-[#111827]">
                                {row.nombreProducto}
                              </td>
                              <td className="px-3 py-3 text-slate-700">
                                {row.color}
                              </td>
                              <td className="px-3 py-3 font-semibold text-[#111827]">
                                {row.talle}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-sm font-extrabold text-[#111827]">
                                {row.cantidad}
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-slate-600">
                                {formatARS(row.costoUnitario)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#1E293B]">
                                {formatARS(row.subtotalCosto)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Pestaña B: Detalle por Cliente (Para repartir) */}
            {innerTab === 'clientes' && (
              <div className="p-4 sm:p-5">
                {selectedTanda.pedidosClientes.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Todavía no hay clientes cargados en esta tanda.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Entregas:{' '}
                        <strong className="text-[#111827]">
                          {deliveredCount} de{' '}
                          {selectedTanda.pedidosClientes.length}
                        </strong>{' '}
                        clientes entregados
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {selectedTanda.pedidosClientes.map((pc) => {
                        const clientUnits = pc.items.reduce(
                          (sum, it) => sum + it.cantidad,
                          0
                        );
                        return (
                          <div
                            key={pc.id}
                            className={`rounded-lg border p-4 transition ${
                              pc.entregado
                                ? 'border-emerald-200 bg-emerald-50/40'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                              <div>
                                <h4
                                  className={`text-sm font-bold ${
                                    pc.entregado
                                      ? 'text-slate-500 line-through'
                                      : 'text-[#111827]'
                                  }`}
                                >
                                  {pc.cliente}
                                </h4>
                                <p className="text-[11px] text-slate-500">
                                  {clientUnits}{' '}
                                  {clientUnits === 1 ? 'unidad' : 'unidades'}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() =>
                                    runTandaAction(() =>
                                      toggleClientDelivered(
                                        selectedTanda.id,
                                        pc.cliente
                                      )
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                                    pc.entregado
                                      ? 'border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {pc.entregado ? (
                                    <>
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Entregado
                                    </>
                                  ) : (
                                    <>
                                      <Clock className="h-3.5 w-3.5" />
                                      Pendiente
                                    </>
                                  )}
                                </button>

                                {isTandaEditable && (
                                  <button
                                    type="button"
                                    title="Eliminar pedido del cliente"
                                    onClick={() =>
                                      runTandaAction(() =>
                                        removeClientOrderFromTanda(
                                          selectedTanda.id,
                                          pc.cliente
                                        )
                                      )
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <ul className="mt-2.5 divide-y divide-slate-100">
                              {pc.items.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 py-1.5 text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-[#111827]">
                                      {item.nombreProducto}
                                    </span>
                                    <span className="ml-1.5 text-slate-500">
                                      · {item.color} · Talle {item.talle}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="rounded bg-[#F5F5F5] px-2 py-0.5 font-mono font-bold text-[#111827]">
                                      × {item.cantidad}
                                    </span>
                                    {isTandaEditable && (
                                      <button
                                        type="button"
                                        title="Quitar ítem"
                                        onClick={() =>
                                          runTandaAction(() =>
                                            removeClientItemFromTanda(
                                              selectedTanda.id,
                                              pc.cliente,
                                              item.id
                                            )
                                          )
                                        }
                                        className="text-slate-400 hover:text-red-600"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>

                            {isTandaEditable && (
                              <div className="mt-2.5 border-t border-slate-100 pt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePrefillClient(pc.cliente)
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E293B] hover:underline"
                                >
                                  <Plus className="h-3 w-3" />
                                  Agregar más prendas a {pc.cliente}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Historial de Tandas */}
          {tandas.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <History className="h-4 w-4 text-[#1E293B]" />
                  Historial de Tandas ({tandas.length})
                </h3>
              </div>

              <div className="divide-y divide-slate-200">
                {tandas.map((t) => {
                  const isSelected = t.id === selectedTanda?.id;
                  const tGrouped = groupTandaItemsForSupplier(t);
                  const tUnits = tGrouped.reduce((s, it) => s + it.cantidad, 0);
                  const tCost = tGrouped.reduce(
                    (s, it) => s + it.subtotalCosto,
                    0
                  );

                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTandaId(t.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 transition ${
                        isSelected
                          ? 'bg-[#F5F5F5]'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#111827] sm:text-sm">
                            {t.nombre}
                          </span>
                          <span
                            className={`rounded-sm border px-2 py-0.5 text-[10px] font-bold ${getEstadoStyle(
                              t.estado
                            )}`}
                          >
                            {t.estado}
                          </span>
                          {t.archivada && (
                            <span className="rounded-sm bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Archivada
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded-sm bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Viéndola ahora
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTime(t.fechaCreacion)} ·{' '}
                          {t.pedidosClientes.length}{' '}
                          {t.pedidosClientes.length === 1
                            ? 'cliente'
                            : 'clientes'}{' '}
                          · {tUnits} u.
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="block text-[10px] uppercase text-slate-400">
                            Costo proveedor
                          </span>
                          <span className="font-mono text-xs font-bold text-[#111827] sm:text-sm">
                            {formatARS(tCost)}
                          </span>
                        </div>
                        {t.pedidosClientes.length === 0 && (
                          <button
                            type="button"
                            title="Eliminar tanda vacía"
                            onClick={(e) => {
                              e.stopPropagation();
                              runTandaAction(() => deleteTanda(t.id));
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
