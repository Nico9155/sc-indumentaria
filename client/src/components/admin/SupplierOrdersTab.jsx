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
  Store,
  PackagePlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS, formatDateTime } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';
import {
  TANDA_ESTADOS,
  groupTandaItemsForSupplier,
  buildSupplierWhatsAppText,
} from '../../services/tandasService';

const OWN_STOCK_LABEL = 'STOCK PROPIO';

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
    impactTandaStock,
  } = useStore();

  const activeProducts = useMemo(
    () =>
      productos
        .filter((p) => p.activo)
        .map((p) => ({
          ...p,
          variantes: p.variantes.filter((v) => v.activa !== false),
        }))
        .filter((p) => p.variantes.length > 0),
    [productos]
  );

  const openTanda = useMemo(
    () => tandas.find((t) => t.estado === 'Abierta' && !t.archivada) || null,
    [tandas]
  );

  const [selectedTandaId, setSelectedTandaId] = useState(() => {
    const firstActive =
      tandas.find((t) => t.estado === 'Abierta' && !t.archivada) ||
      tandas.find((t) => !t.archivada) ||
      tandas[0];
    return firstActive?.id || null;
  });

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

  const [innerTab, setInnerTab] = useState('proveedor');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [copied, setCopied] = useState(false);

  // Modo de destino: 'stock_propio' (por defecto) | 'cliente'
  const [destinoMode, setDestinoMode] = useState('stock_propio');
  const clientInputRef = useRef(null);
  const [clienteNombre, setClienteNombre] = useState('');

  // Selector de producto y curva múltiple (colores y talles)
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

  // Todos los talles únicos del producto manteniendo su orden natural
  const productSizes = useMemo(() => {
    if (!selectedProduct) return [];
    const seen = new Set();
    const list = [];
    for (const v of selectedProduct.variantes) {
      if (!seen.has(v.talle)) {
        seen.add(v.talle);
        list.push(v.talle);
      }
    }
    return list;
  }, [selectedProduct]);

  const [selectedColors, setSelectedColors] = useState([]);
  const [selectedSizes, setSelectedSizes] = useState([]);
  const [cantidad, setCantidad] = useState(1);
  const [draftItems, setDraftItems] = useState([]);
  const [formFeedback, setFormFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [confirmImpactId, setConfirmImpactId] = useState(null);

  // Al cambiar de producto, dejar preseleccionado el primer color y primer talle
  useEffect(() => {
    if (colors.length > 0) {
      setSelectedColors([colors[0].color]);
    } else {
      setSelectedColors([]);
    }
    if (productSizes.length > 0) {
      setSelectedSizes([productSizes[0]]);
    } else {
      setSelectedSizes([]);
    }
  }, [selectedProduct?.id]);

  useEffect(() => {
    setEditingName(false);
    setFormFeedback('');
    setActionError('');
    setActionSuccess('');
    setConfirmImpactId(null);
  }, [selectedTandaId]);

  const toggleColorSelection = (colorName) => {
    setSelectedColors((prev) =>
      prev.includes(colorName)
        ? prev.filter((c) => c !== colorName)
        : [...prev, colorName]
    );
  };

  const toggleAllColors = () => {
    if (selectedColors.length === colors.length) {
      setSelectedColors([]);
    } else {
      setSelectedColors(colors.map((c) => c.color));
    }
  };

  const toggleSizeSelection = (talle) => {
    setSelectedSizes((prev) =>
      prev.includes(talle)
        ? prev.filter((t) => t !== talle)
        : [...prev, talle]
    );
  };

  const toggleAllSizes = () => {
    if (selectedSizes.length === productSizes.length) {
      setSelectedSizes([]);
    } else {
      setSelectedSizes([...productSizes]);
    }
  };

  // Variantes exactas que coinciden con los colores y talles marcados
  const matchingCurveVariants = useMemo(() => {
    if (!selectedProduct || selectedColors.length === 0 || selectedSizes.length === 0) {
      return [];
    }
    const colorSet = new Set(selectedColors);
    const sizeSet = new Set(selectedSizes);
    return selectedProduct.variantes.filter(
      (v) => colorSet.has(v.color) && sizeSet.has(v.talle)
    );
  }, [selectedProduct, selectedColors, selectedSizes]);

  const unitQty = Math.max(1, Math.trunc(Number(cantidad) || 1));
  const curveTotalUnits = matchingCurveVariants.length * unitQty;
  const curveTotalCost = matchingCurveVariants.reduce(
    (sum, v) => sum + (v.costo || 0) * unitQty,
    0
  );

  const runTandaAction = async (fn) => {
    setActionError('');
    setBusyAction(true);
    try {
      return await fn();
    } catch (err) {
      setActionError(
        err.message || 'No se pudo completar la operación en la tanda.'
      );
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

  const handleAddCurveToDraft = (e) => {
    e.preventDefault();
    if (!selectedProduct || matchingCurveVariants.length === 0) return;
    setFormFeedback('');

    setDraftItems((prev) => {
      const next = [...prev];
      for (const v of matchingCurveVariants) {
        const sameIdx = next.findIndex((it) => it.varianteId === v.id);
        if (sameIdx !== -1) {
          next[sameIdx] = {
            ...next[sameIdx],
            cantidad: next[sameIdx].cantidad + unitQty,
          };
        } else {
          next.push({
            uid: `${v.id}-${Date.now()}-${Math.random()}`,
            varianteId: v.id,
            productoId: selectedProduct.id,
            nombreProducto: selectedProduct.nombre,
            color: v.color,
            talle: v.talle,
            cantidad: unitQty,
            costoUnitario: v.costo || 0,
          });
        }
      }
      return next;
    });
    setCantidad(1);
  };

  const handleRemoveDraftItem = (uid) => {
    setDraftItems((prev) => prev.filter((it) => it.uid !== uid));
  };

  const handleClearDraft = () => {
    setDraftItems([]);
  };

  const targetDestinationName =
    destinoMode === 'stock_propio' ? OWN_STOCK_LABEL : clienteNombre.trim();

  const handleSaveClientOrder = async () => {
    if (!selectedTanda || selectedTanda.estado !== 'Abierta' || busyAction) return;
    if (!targetDestinationName || draftItems.length === 0) return;

    const savedUnits = draftItems.reduce((s, it) => s + it.cantidad, 0);
    const labelShown =
      destinoMode === 'stock_propio'
        ? 'Stock Propio (Local)'
        : targetDestinationName;

    const ok = await runTandaAction(async () => {
      await saveClientOrderInTanda(
        selectedTanda.id,
        targetDestinationName,
        draftItems
      );
      return true;
    });

    if (ok) {
      setFormFeedback(
        `Se guardaron ${savedUnits} u. en la tanda para ${labelShown}.`
      );
      if (destinoMode === 'cliente') {
        setClienteNombre('');
      }
      setDraftItems([]);
      setCantidad(1);
    }
  };

  const handlePrefillClient = (pc) => {
    if (pc.esStockPropio) {
      setDestinoMode('stock_propio');
    } else {
      setDestinoMode('cliente');
      setClienteNombre(pc.cliente);
      setTimeout(() => clientInputRef.current?.focus(), 50);
    }
    setFormFeedback('');
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleImpactOwnStock = async () => {
    if (!selectedTanda || busyAction) return;
    if (confirmImpactId !== selectedTanda.id) {
      setConfirmImpactId(selectedTanda.id);
      setTimeout(() => {
        setConfirmImpactId((prev) =>
          prev === selectedTanda.id ? null : prev
        );
      }, 4500);
      return;
    }

    setConfirmImpactId(null);
    setActionSuccess('');
    const res = await runTandaAction(() => impactTandaStock(selectedTanda.id));
    if (res) {
      setActionSuccess(
        `¡Listo! Se sumaron ${res.unidadesIngresadas} unidades (${res.variantesActualizadas} variantes) de Stock Propio al inventario real y se auditó la ENTRADA.`
      );
    }
  };

  // Cálculos de la tanda seleccionada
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

  const ownStockUnitsInTanda = useMemo(() => {
    if (!selectedTanda) return 0;
    const ownGroup = selectedTanda.pedidosClientes.find((pc) => pc.esStockPropio);
    if (!ownGroup) return 0;
    return ownGroup.items.reduce((sum, it) => sum + it.cantidad, 0);
  }, [selectedTanda]);

  const externalClientsInTanda = useMemo(() => {
    if (!selectedTanda) return [];
    return selectedTanda.pedidosClientes.filter((pc) => !pc.esStockPropio);
  }, [selectedTanda]);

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
            Armá pedidos por curva para Stock Propio o encargos de clientes, copiá
            la lista para WhatsApp y al recibir la caja impactalo directo en Stock.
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

      {actionSuccess && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {actionSuccess}
          </span>
          <button
            type="button"
            onClick={() => setActionSuccess('')}
            className="text-emerald-600 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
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
            Creá tu primera tanda abierta para cargar curvas de Stock Propio o
            pedidos de clientes y armar la lista para el proveedor.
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

                  {selectedTanda.stockImpactado && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Stock ingresado
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  Creada el {formatDateTime(selectedTanda.fechaCreacion)} ·{' '}
                  <strong className="text-[#111827]">
                    {totalUnidadesTanda} u. totales
                  </strong>
                  {ownStockUnitsInTanda > 0 && (
                    <>
                      {' '}
                      ({ownStockUnitsInTanda} u. Stock Propio)
                    </>
                  )}{' '}
                  · Costo proveedor:{' '}
                  <strong className="text-[#1E293B]">
                    {formatARS(totalCostoTanda)}
                  </strong>
                </p>
              </div>

              {/* Controles de estado + Ingresar a Stock + Archivar */}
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

                {/* Botón Ingresar Stock Propio cuando la tanda está Recibida */}
                {selectedTanda.estado === 'Recibida' &&
                  ownStockUnitsInTanda > 0 &&
                  !selectedTanda.stockImpactado && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleImpactOwnStock}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold text-white shadow-xs transition disabled:opacity-60 ${
                        confirmImpactId === selectedTanda.id
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <PackagePlus className="h-4 w-4" />
                      {confirmImpactId === selectedTanda.id
                        ? `Confirmar ingreso (+${ownStockUnitsInTanda} u.)`
                        : `Sumar Stock Propio (+${ownStockUnitsInTanda} u.)`}
                    </button>
                  )}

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

          {/* Constructor de Curvas y Pedidos (solo cuando la tanda está Abierta) */}
          {isTandaEditable && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <PackagePlus className="h-4 w-4 text-[#1E293B]" />
                  Cargar Prendas / Curva Rápida a la Tanda
                </h4>
                {formFeedback && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {formFeedback}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Izquierda: Destino + Selector múltiple de colores y talles */}
                <form
                  onSubmit={handleAddCurveToDraft}
                  className="space-y-4 lg:col-span-7"
                >
                  {/* 1. Destino del pedido */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      1. ¿Para quién es esta mercadería?
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDestinoMode('stock_propio')}
                        className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-bold transition ${
                          destinoMode === 'stock_propio'
                            ? 'border-[#1E293B] bg-[#1E293B] text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Store className="h-4 w-4 shrink-0" />
                        Stock Propio (Local)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDestinoMode('cliente')}
                        className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-bold transition ${
                          destinoMode === 'cliente'
                            ? 'border-[#1E293B] bg-[#1E293B] text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <UserPlus className="h-4 w-4 shrink-0" />
                        Encargo de Cliente
                      </button>
                    </div>

                    {destinoMode === 'cliente' && (
                      <div className="mt-2.5">
                        <input
                          ref={clientInputRef}
                          type="text"
                          list="clientes-tanda-list"
                          value={clienteNombre}
                          onChange={(e) => setClienteNombre(e.target.value)}
                          placeholder="Nombre del cliente (ej. Juan Pérez / Taller San Martín)"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
                        />
                        <datalist id="clientes-tanda-list">
                          {externalClientsInTanda.map((pc) => (
                            <option key={pc.id} value={pc.cliente} />
                          ))}
                        </datalist>

                        {externalClientsInTanda.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-slate-400">
                              Sumar a existente:
                            </span>
                            {externalClientsInTanda.map((pc) => (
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
                    )}
                  </div>

                  {/* 2. Producto */}
                  <div className="border-t border-slate-100 pt-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      2. Producto
                    </label>
                    <select
                      value={selectedProduct?.id || ''}
                      onChange={(e) => setSelectedProdId(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
                    >
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} — Costo unit.:{' '}
                          {formatARS(p.variantes[0]?.costo || 0)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Selección múltiple de Colores */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        3. Colores ({selectedColors.length} de {colors.length})
                      </label>
                      <button
                        type="button"
                        onClick={toggleAllColors}
                        className="text-[11px] font-bold text-[#1E293B] hover:underline"
                      >
                        {selectedColors.length === colors.length
                          ? 'Desmarcar todos'
                          : 'Seleccionar todos'}
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {colors.map((c) => {
                        const active = selectedColors.includes(c.color);
                        return (
                          <button
                            key={c.color}
                            type="button"
                            onClick={() => toggleColorSelection(c.color)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'border-[#1E293B] bg-[#1E293B] text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-slate-300"
                              style={{ backgroundColor: c.hex }}
                            />
                            {c.color}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Selección múltiple de Talles */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        4. Talles ({selectedSizes.length} de {productSizes.length})
                      </label>
                      <button
                        type="button"
                        onClick={toggleAllSizes}
                        className="text-[11px] font-bold text-[#1E293B] hover:underline"
                      >
                        {selectedSizes.length === productSizes.length
                          ? 'Desmarcar todos'
                          : 'Seleccionar todos'}
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {productSizes.map((talle) => {
                        const active = selectedSizes.includes(talle);
                        return (
                          <button
                            key={talle}
                            type="button"
                            onClick={() => toggleSizeSelection(talle)}
                            className={`inline-flex h-8 min-w-9 items-center justify-center rounded-md border px-2.5 text-xs font-semibold transition ${
                              active
                                ? 'border-[#111827] bg-[#111827] text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-[#1E293B]'
                            }`}
                          >
                            {talle}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5. Cantidad por cada combinación + Botón Agregar */}
                  <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
                    <div className="sm:w-36">
                      <label className="block text-xs font-semibold text-slate-700">
                        Cant. por variante
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={cantidad}
                        onChange={(e) => setCantidad(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-[#111827] focus:border-[#1E293B] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={matchingCurveVariants.length === 0}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#1E293B] bg-[#F5F5F5] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1E293B] transition hover:bg-[#1E293B] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <Plus className="h-4 w-4" />
                      {matchingCurveVariants.length > 0
                        ? `Agregar ${curveTotalUnits} u. (${matchingCurveVariants.length} var. · ${formatARS(
                            curveTotalCost
                          )})`
                        : 'Seleccioná al menos 1 color y 1 talle'}
                    </button>
                  </div>
                </form>

                {/* Derecha: Borrador actual antes de guardar en la tanda */}
                <div className="flex flex-col justify-between rounded-md border border-slate-200 bg-[#F5F5F5]/70 p-3.5 lg:col-span-5">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <span className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                          Borrador actual ({draftTotalUnits} u.)
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          Destino:{' '}
                          <strong className="text-[#111827]">
                            {destinoMode === 'stock_propio'
                              ? 'Stock Propio (Local)'
                              : clienteNombre.trim() || 'Sin nombre aún'}
                          </strong>
                        </span>
                      </div>
                      {draftItems.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearDraft}
                          className="text-[11px] font-semibold text-red-600 hover:underline"
                        >
                          Vaciar
                        </button>
                      )}
                    </div>

                    {draftItems.length === 0 ? (
                      <p className="py-10 text-center text-xs text-slate-400">
                        Elegí colores y talles a la izquierda (ej. &quot;Seleccionar
                        todos&quot;) y tocá Agregar para armar el lote.
                      </p>
                    ) : (
                      <ul className="max-h-72 divide-y divide-slate-200 overflow-y-auto py-1 pr-1">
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
                      disabled={
                        !targetDestinationName ||
                        draftItems.length === 0 ||
                        busyAction
                      }
                      onClick={handleSaveClientOrder}
                      className="w-full rounded-md bg-[#111827] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {busyAction
                        ? 'Guardando en la tanda...'
                        : destinoMode === 'stock_propio'
                        ? 'Guardar en la Tanda (Stock Propio)'
                        : 'Guardar Pedido del Cliente'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Doble vista automática dentro de la Tanda */}
          <div className="rounded-lg border border-slate-200 bg-white">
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
                  Detalle por Destino / Cliente (
                  {selectedTanda.pedidosClientes.length})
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

            {/* Pestaña A: Resumen para el Proveedor */}
            {innerTab === 'proveedor' && (
              <div className="p-4 sm:p-5">
                {groupedItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Todavía no hay prendas cargadas en esta tanda.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-md border border-slate-200 bg-[#F5F5F5] p-3.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Total de unidades a pedir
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

            {/* Pestaña B: Detalle por Destino / Cliente */}
            {innerTab === 'clientes' && (
              <div className="p-4 sm:p-5">
                {selectedTanda.pedidosClientes.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Todavía no hay pedidos cargados en esta tanda.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Completados:{' '}
                        <strong className="text-[#111827]">
                          {deliveredCount} de{' '}
                          {selectedTanda.pedidosClientes.length}
                        </strong>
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
                                : pc.esStockPropio
                                ? 'border-[#1E293B]/30 bg-slate-50/60'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4
                                    className={`text-sm font-bold ${
                                      pc.entregado
                                        ? 'text-slate-500 line-through'
                                        : 'text-[#111827]'
                                    }`}
                                  >
                                    {pc.esStockPropio
                                      ? 'Stock Propio (Local)'
                                      : pc.cliente}
                                  </h4>
                                  {pc.esStockPropio && (
                                    <span className="rounded bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                      Reposición
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {clientUnits}{' '}
                                  {clientUnits === 1 ? 'unidad' : 'unidades'}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {!pc.esStockPropio && (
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
                                )}

                                {pc.esStockPropio && selectedTanda.stockImpactado && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    En Stock
                                  </span>
                                )}

                                {isTandaEditable && (
                                  <button
                                    type="button"
                                    title="Eliminar lote completo"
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

                            <ul className="mt-2.5 max-h-56 divide-y divide-slate-100 overflow-y-auto pr-1">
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
                                  onClick={() => handlePrefillClient(pc)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E293B] hover:underline"
                                >
                                  <Plus className="h-3 w-3" />
                                  Sumar más prendas a{' '}
                                  {pc.esStockPropio
                                    ? 'Stock Propio'
                                    : pc.cliente}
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
                          {t.stockImpactado && (
                            <span className="rounded-sm bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Stock ingresado
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded-sm bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Viéndola ahora
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTime(t.fechaCreacion)} · {tUnits} u.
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
