import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Eye,
  Minus,
  Trash2,
  X,
  Check,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS } from '../../utils/format';
import { getTotalStock, getProductColors } from '../../utils/productHelpers';

const IMAGE_PRESETS = [
  { label: 'Pantalón Cargo Azul', url: '/productos/pantalon-cargo-azul.jpg' },
  { label: 'Pantalón Cargo Negro', url: '/productos/pantalon-cargo-negro.jpg' },
  { label: 'Bermuda Cargo Azul', url: '/productos/bermuda-cargo-azul.jpg' },
  { label: 'Bermuda Cargo Beige', url: '/productos/bermuda-cargo-beige.jpg' },
  { label: 'Remera Algodón Negro', url: '/productos/remera-algodon-negro.jpg' },
  { label: 'Chomba Piqué Azul Marino', url: '/productos/chomba-pique-azul-marino.jpg' },
  { label: 'Buzo Frisa Verde', url: '/productos/buzo-frisa-verde.jpg' },
  { label: 'Gorra Gabardina Negro', url: '/productos/gorra-gabardina-negro.jpg' },
  { label: 'Guante Nitrilo Negro', url: '/productos/guante-nitrilo-negro.jpg' },
];

const EMPTY_VARIANT = {
  color: 'Negro',
  color_hex: '#111827',
  talle: 'M',
  stock: 0,
  costo: 10000,
  precio_normal: 22000,
  precio_mayorista: 17000,
  imagen_url: '/productos/remera-algodon-negro.jpg',
};

export default function ProductsStockTab() {
  const {
    categorias,
    productos,
    applyStockChanges,
    toggleProductActive,
    createProduct,
  } = useStore();

  const [expandedId, setExpandedId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Estado de la barra de ajuste rápido por curva (dentro del producto abierto)
  const [showCurveBar, setShowCurveBar] = useState(false);
  const [curveColors, setCurveColors] = useState([]);
  const [curveSizes, setCurveSizes] = useState([]);
  const [curveQty, setCurveQty] = useState(1);

  // Cambios de stock pendientes: { [varianteId]: { productoId, varianteId, newStock } }
  const [pendingStocks, setPendingStocks] = useState({});
  const [stockSavedMsg, setStockSavedMsg] = useState('');
  const [stockError, setStockError] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Estado formulario nuevo producto
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id || 1);
  const [descripcion, setDescripcion] = useState('');
  const [minMayorista, setMinMayorista] = useState(5);
  const [variantes, setVariantes] = useState([{ ...EMPTY_VARIANT }]);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    if (categorias.length > 0 && !categorias.some((c) => c.id === categoriaId)) {
      setCategoriaId(categorias[0].id);
    }
  }, [categorias, categoriaId]);

  // Inicializar curva con todos los colores y talles al expandir un producto
  useEffect(() => {
    setShowCurveBar(false);
    const prod = productos.find((p) => p.id === expandedId);
    if (!prod) {
      setCurveColors([]);
      setCurveSizes([]);
      return;
    }
    const cols = getProductColors(prod).map((c) => c.color);
    const szs = Array.from(new Set(prod.variantes.map((v) => v.talle)));
    setCurveColors(cols);
    setCurveSizes(szs);
    setCurveQty(1);
  }, [expandedId, productos]);

  const handleApplyCurveToProduct = (prod, mode) => {
    if (curveColors.length === 0 || curveSizes.length === 0) return;
    setStockSavedMsg('');
    setStockError('');
    const amount = Math.max(0, Math.trunc(Number(curveQty) || 0));
    const colorSet = new Set(curveColors);
    const sizeSet = new Set(curveSizes);

    setPendingStocks((prev) => {
      const next = { ...prev };
      for (const v of prod.variantes) {
        if (!colorSet.has(v.color) || !sizeSet.has(v.talle)) continue;
        const currentShown =
          next[v.id] !== undefined ? next[v.id].newStock : v.stock;
        const target =
          mode === 'add'
            ? Math.max(0, currentShown + amount)
            : mode === 'sub'
            ? Math.max(0, currentShown - amount)
            : Math.max(0, amount);

        if (target === v.stock) {
          delete next[v.id];
        } else {
          next[v.id] = {
            productoId: prod.id,
            varianteId: v.id,
            newStock: target,
          };
        }
      }
      return next;
    });
  };

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c.nombre]));

  const pendingList = useMemo(
    () => Object.values(pendingStocks),
    [pendingStocks]
  );
  const pendingCount = pendingList.length;

  const handleStageStock = (productoId, variant, rawValue) => {
    setStockSavedMsg('');
    const nextVal = Math.max(0, Number(rawValue) || 0);
    setPendingStocks((prev) => {
      if (nextVal === variant.stock) {
        const copy = { ...prev };
        delete copy[variant.id];
        return copy;
      }
      return {
        ...prev,
        [variant.id]: {
          productoId,
          varianteId: variant.id,
          newStock: nextVal,
        },
      };
    });
  };

  const handleConfirmStockChanges = async () => {
    if (pendingCount === 0 || savingStock) return;
    setStockError('');
    setSavingStock(true);
    try {
      const res = await applyStockChanges(pendingList);
      setPendingStocks({});
      if (res.applied > 0) {
        setStockSavedMsg(
          `Se confirmaron ${res.applied} ${
            res.applied === 1 ? 'ajuste de stock' : 'ajustes de stock'
          } en la base de datos y se registraron en el Historial.`
        );
      }
    } catch (err) {
      setStockError(err.message || 'No se pudieron aplicar los ajustes de stock.');
    } finally {
      setSavingStock(false);
    }
  };

  const handleCancelStockChanges = () => {
    setPendingStocks({});
    setStockSavedMsg('');
    setStockError('');
  };

  const handleAddVariantRow = () => {
    const last = variantes[variantes.length - 1] || EMPTY_VARIANT;
    setVariantes((prev) => [...prev, { ...last, talle: '' }]);
  };

  const handleVariantChange = (idx, field, value) => {
    setVariantes((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v))
    );
  };

  const handleRemoveVariantRow = (idx) => {
    setVariantes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (creatingProduct) return;
    const validVariants = variantes.filter(
      (v) => v.color.trim() && v.talle.trim()
    );
    if (!nombre.trim() || validVariants.length === 0) return;

    setCreateError('');
    setCreatingProduct(true);
    try {
      await createProduct({
        nombre,
        codigo,
        categoria_id: categoriaId,
        descripcion:
          descripcion.trim() ||
          'Prenda de indumentaria clásica y resistente SC Indumentaria.',
        min_mayorista: minMayorista,
        variantes: validVariants,
      });

      setNombre('');
      setCodigo('');
      setDescripcion('');
      setMinMayorista(5);
      setVariantes([{ ...EMPTY_VARIANT }]);
      setShowCreateModal(false);
    } catch (err) {
      setCreateError(err.message || 'No se pudo crear el producto.');
    } finally {
      setCreatingProduct(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#111827] sm:text-lg">
            Productos y Control de Stock
          </h2>
          <p className="text-xs text-slate-500">
            Ajustá una o varias variantes y luego presioná{' '}
            <strong className="text-[#111827]">Confirmar cambios</strong> para
            aplicarlos y registrarlos en el historial.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#111827]"
        >
          <Plus className="h-4 w-4" />
          Nuevo Producto
        </button>
      </div>

      {/* Barra fija de confirmación de cambios pendientes */}
      {pendingCount > 0 && (
        <div className="sticky top-[108px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E293B] bg-[#1E293B] px-4 py-3 text-white shadow-md">
          <div className="text-xs sm:text-sm">
            <span className="font-bold">
              {pendingCount}{' '}
              {pendingCount === 1
                ? 'cambio de stock pendiente'
                : 'cambios de stock pendientes'}
            </span>
            <span className="ml-2 hidden text-slate-300 sm:inline">
              Confirmá para guardar y registrar en el historial de movimientos.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancelStockChanges}
              className="rounded-md border border-slate-500 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingStock}
              onClick={handleConfirmStockChanges}
              className="inline-flex items-center gap-1.5 rounded-md bg-white px-3.5 py-1.5 text-xs font-bold text-[#111827] transition hover:bg-slate-100 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {savingStock ? 'Guardando...' : 'Confirmar cambios'}
            </button>
          </div>
        </div>
      )}

      {stockError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {stockError}
        </div>
      )}

      {/* Mensaje de confirmación */}
      {stockSavedMsg && pendingCount === 0 && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-[#1E293B]/20 bg-white px-4 py-2.5 text-xs font-medium text-[#111827]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#1E293B]" />
            {stockSavedMsg}
          </span>
          <button
            type="button"
            onClick={() => setStockSavedMsg('')}
            className="text-slate-400 hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Lista de productos */}
      <div className="space-y-3">
        {productos.map((prod) => {
          const isExpanded = expandedId === prod.id;
          const totalStock = getTotalStock(prod);
          const colors = getProductColors(prod);
          const firstImg = colors[0]?.imagen_url;
          const prodPendingCount = prod.variantes.filter(
            (v) => pendingStocks[v.id] !== undefined
          ).length;

          return (
            <div
              key={prod.id}
              className={`overflow-hidden rounded-lg border bg-white transition ${
                prod.activo
                  ? 'border-slate-200'
                  : 'border-slate-200 bg-slate-50/80 opacity-75'
              }`}
            >
              {/* Cabecera del producto */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4">
                <div
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
                  onClick={() => setExpandedId(isExpanded ? null : prod.id)}
                >
                  <img
                    src={firstImg}
                    alt={prod.nombre}
                    className="h-14 w-12 shrink-0 rounded-sm bg-[#F5F5F5] object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-[#111827]">
                        {prod.nombre}
                      </span>
                      <span className="rounded-sm bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                        {prod.codigo}
                      </span>
                      {!prod.activo && (
                        <span className="rounded-sm bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          Inactivo
                        </span>
                      )}
                      {prodPendingCount > 0 && (
                        <span className="rounded-sm bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {prodPendingCount} sin confirmar
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {catMap[prod.categoria_id]} · {colors.length}{' '}
                      {colors.length === 1 ? 'color' : 'colores'} ·{' '}
                      {prod.variantes.length} variantes ·{' '}
                      <strong className="text-[#111827]">
                        {totalStock} u. en stock
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleProductActive(prod.id)}
                    title={
                      prod.activo
                        ? 'Desactivar producto del catálogo público'
                        : 'Reactivar producto en el catálogo público'
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                      prod.activo
                        ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        : 'border-[#1E293B] bg-[#1E293B] text-white hover:bg-[#111827]'
                    }`}
                  >
                    {prod.activo ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Desactivar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Reactivar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : prod.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-slate-200"
                  >
                    Stock
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Tabla de variantes con edición pendiente de stock */}
              {isExpanded && (() => {
                const uniqueSizes = Array.from(
                  new Set(prod.variantes.map((v) => v.talle))
                );
                const matchedCount = prod.variantes.filter(
                  (v) =>
                    curveColors.includes(v.color) && curveSizes.includes(v.talle)
                ).length;

                return (
                <div className="border-t border-slate-200 bg-[#F5F5F5]/60">
                  {/* Barra de Ajuste Rápido por Curva */}
                  <div className="border-b border-slate-200 bg-white px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCurveBar((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E293B] hover:text-[#111827]"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        {showCurveBar
                          ? 'Ocultar ajuste rápido por curva'
                          : 'Ajuste rápido por curva (varios colores y talles a la vez)'}
                      </button>
                    </div>

                    {showCurveBar && (
                      <div className="mt-3 space-y-3 rounded-md border border-slate-200 bg-[#F5F5F5] p-3">
                        {/* Colores */}
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                            <span>
                              Colores ({curveColors.length} de {colors.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCurveColors(
                                  curveColors.length === colors.length
                                    ? []
                                    : colors.map((c) => c.color)
                                )
                              }
                              className="font-bold text-[#1E293B] hover:underline"
                            >
                              {curveColors.length === colors.length
                                ? 'Desmarcar todos'
                                : 'Seleccionar todos'}
                            </button>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {colors.map((c) => {
                              const active = curveColors.includes(c.color);
                              return (
                                <button
                                  key={c.color}
                                  type="button"
                                  onClick={() =>
                                    setCurveColors((prev) =>
                                      prev.includes(c.color)
                                        ? prev.filter((x) => x !== c.color)
                                        : [...prev, c.color]
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs font-medium transition ${
                                    active
                                      ? 'border-[#1E293B] bg-[#1E293B] text-white'
                                      : 'border-slate-300 bg-white text-slate-700'
                                  }`}
                                >
                                  <span
                                    className="h-2.5 w-2.5 rounded-full border border-slate-300"
                                    style={{ backgroundColor: c.hex }}
                                  />
                                  {c.color}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Talles */}
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                            <span>
                              Talles ({curveSizes.length} de {uniqueSizes.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCurveSizes(
                                  curveSizes.length === uniqueSizes.length
                                    ? []
                                    : [...uniqueSizes]
                                )
                              }
                              className="font-bold text-[#1E293B] hover:underline"
                            >
                              {curveSizes.length === uniqueSizes.length
                                ? 'Desmarcar todos'
                                : 'Seleccionar todos'}
                            </button>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {uniqueSizes.map((talle) => {
                              const active = curveSizes.includes(talle);
                              return (
                                <button
                                  key={talle}
                                  type="button"
                                  onClick={() =>
                                    setCurveSizes((prev) =>
                                      prev.includes(talle)
                                        ? prev.filter((x) => x !== talle)
                                        : [...prev, talle]
                                    )
                                  }
                                  className={`inline-flex h-7 min-w-8 items-center justify-center rounded border px-2 text-xs font-semibold transition ${
                                    active
                                      ? 'border-[#111827] bg-[#111827] text-white'
                                      : 'border-slate-300 bg-white text-slate-700'
                                  }`}
                                >
                                  {talle}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Cantidad + Acciones */}
                        <div className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-2.5">
                          <div className="w-24">
                            <label className="block text-[11px] font-semibold text-slate-700">
                              Unidades
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={curveQty}
                              onChange={(e) => setCurveQty(e.target.value)}
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#111827]"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={matchedCount === 0}
                            onClick={() => handleApplyCurveToProduct(prod, 'add')}
                            className="rounded-md bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#111827] disabled:opacity-40"
                          >
                            Sumar +{Math.max(0, Math.trunc(Number(curveQty) || 0))} a{' '}
                            {matchedCount} var.
                          </button>

                          <button
                            type="button"
                            disabled={matchedCount === 0}
                            onClick={() => handleApplyCurveToProduct(prod, 'set')}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            Fijar en {Math.max(0, Math.trunc(Number(curveQty) || 0))}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-[#F5F5F5] text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Color</th>
                          <th className="px-3 py-2.5">Talle</th>
                          <th className="px-3 py-2.5 text-right">Costo</th>
                          <th className="px-3 py-2.5 text-right">Normal</th>
                          <th className="px-3 py-2.5 text-right">Mayorista</th>
                          <th className="px-4 py-2.5 text-right">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {prod.variantes.map((v) => {
                          const pendingEntry = pendingStocks[v.id];
                          const isPending = pendingEntry !== undefined;
                          const displayStock = isPending
                            ? pendingEntry.newStock
                            : v.stock;
                          const diff = displayStock - v.stock;

                          return (
                            <tr
                              key={v.id}
                              className={
                                isPending
                                  ? 'bg-amber-50/70'
                                  : 'hover:bg-slate-50'
                              }
                            >
                              <td className="px-4 py-2.5 font-medium text-[#111827]">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300"
                                    style={{ backgroundColor: v.color_hex }}
                                  />
                                  {v.color}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-[#111827]">
                                {v.talle}
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-600">
                                {formatARS(v.costo)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold text-[#111827]">
                                {formatARS(v.precio_normal)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[#1E293B]">
                                {v.precio_mayorista > 0
                                  ? formatARS(v.precio_mayorista)
                                  : '—'}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-end gap-1.5">
                                  {isPending && (
                                    <span className="mr-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                      {v.stock} → {displayStock} (
                                      {diff > 0 ? `+${diff}` : diff})
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    aria-label="Restar 1 unidad"
                                    onClick={() =>
                                      handleStageStock(
                                        prod.id,
                                        v,
                                        displayStock - 1
                                      )
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min="0"
                                    value={displayStock}
                                    onChange={(e) =>
                                      handleStageStock(
                                        prod.id,
                                        v,
                                        e.target.value
                                      )
                                    }
                                    className={`h-7 w-14 rounded border text-center text-xs font-bold focus:border-[#1E293B] focus:outline-none ${
                                      isPending
                                        ? 'border-amber-500 bg-white text-[#111827]'
                                        : displayStock === 0
                                        ? 'border-red-300 bg-red-50 text-red-700'
                                        : 'border-slate-300 bg-white text-[#111827]'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    aria-label="Sumar 1 unidad"
                                    onClick={() =>
                                      handleStageStock(
                                        prod.id,
                                        v,
                                        displayStock + 1
                                      )
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Modal Crear Nuevo Producto */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#111827]">
                Nuevo Producto con Variantes
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#111827]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-5">
              {createError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {createError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nombre del producto *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Pantalón Grafa Clásico"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E293B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Código SKU
                  </label>
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Ej. PAN01"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#1E293B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Categoría
                  </label>
                  <select
                    value={categoriaId}
                    onChange={(e) => setCategoriaId(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1E293B] focus:outline-none"
                  >
                    {categorias.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Mín. Mayorista (u.)
                  </label>
                  <input
                    type="number"
                    min="2"
                    value={minMayorista}
                    onChange={(e) => setMinMayorista(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E293B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Descripción breve
                  </label>
                  <input
                    type="text"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Tela, corte, uso..."
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E293B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Variantes */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Variantes (Color + Talle + Precios + Stock)
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddVariantRow}
                    className="inline-flex items-center gap-1 rounded bg-[#F5F5F5] px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:bg-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar variante
                  </button>
                </div>

                <div className="mt-2.5 space-y-3">
                  {variantes.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200 bg-[#F5F5F5]/70 p-3"
                    >
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
                        <div className="col-span-2 sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-600">
                            Color
                          </label>
                          <div className="mt-1 flex gap-1.5">
                            <input
                              type="color"
                              value={v.color_hex}
                              onChange={(e) =>
                                handleVariantChange(idx, 'color_hex', e.target.value)
                              }
                              className="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                            />
                            <input
                              type="text"
                              required
                              value={v.color}
                              onChange={(e) =>
                                handleVariantChange(idx, 'color', e.target.value)
                              }
                              placeholder="Ej. Azul Marino"
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600">
                            Talle *
                          </label>
                          <input
                            type="text"
                            required
                            value={v.talle}
                            onChange={(e) =>
                              handleVariantChange(idx, 'talle', e.target.value)
                            }
                            placeholder="L / 44"
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600">
                            Stock
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) =>
                              handleVariantChange(idx, 'stock', e.target.value)
                            }
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600">
                            Costo ($)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={v.costo}
                            onChange={(e) =>
                              handleVariantChange(idx, 'costo', e.target.value)
                            }
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600">
                            Normal ($)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={v.precio_normal}
                            onChange={(e) =>
                              handleVariantChange(
                                idx,
                                'precio_normal',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2.5">
                        <div className="w-36">
                          <label className="block text-[11px] font-medium text-slate-600">
                            Mayorista ($)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={v.precio_mayorista}
                            onChange={(e) =>
                              handleVariantChange(
                                idx,
                                'precio_mayorista',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </div>

                        <div className="min-w-[180px] flex-1">
                          <label className="block text-[11px] font-medium text-slate-600">
                            Foto de muestra
                          </label>
                          <select
                            value={v.imagen_url}
                            onChange={(e) =>
                              handleVariantChange(idx, 'imagen_url', e.target.value)
                            }
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {IMAGE_PRESETS.map((img) => (
                              <option key={img.url} value={img.url}>
                                {img.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {variantes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveVariantRow(idx)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Quitar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingProduct}
                  className="rounded-md bg-[#1E293B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#111827] disabled:opacity-60"
                >
                  {creatingProduct ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
