import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Eye,
  Minus,
  X,
  Check,
  CheckCircle2,
  Layers,
  Pencil,
  FolderTree,
  Package,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS } from '../../utils/format';
import { getTotalStock, getProductColors } from '../../utils/productHelpers';
import ProductFormModal from './ProductFormModal';
import CategoryFormModal from './CategoryFormModal';

export default function ProductsStockTab({ editMode = false }) {
  const {
    categorias,
    productos,
    applyStockChanges,
    toggleProductActive,
    createProduct,
    updateProduct,
    createCategory,
    updateCategory,
    toggleCategoryActive,
  } = useStore();

  const [expandedId, setExpandedId] = useState(null);
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false);

  // Modales de catálogo (solo en Modo Editar)
  const [productModalState, setProductModalState] = useState(null); // { mode: 'create' | 'edit', product: obj | null }
  const [categoryModalState, setCategoryModalState] = useState(null); // { mode: 'create' | 'edit', category: obj | null }
  const [togglingProdId, setTogglingProdId] = useState(null);
  const [togglingCatId, setTogglingCatId] = useState(null);
  const [catalogNotice, setCatalogNotice] = useState('');

  // Al desactivar Modo Editar, cerrar modales y panel de categorías
  useEffect(() => {
    if (!editMode) {
      setProductModalState(null);
      setCategoryModalState(null);
      setShowCategoriesPanel(false);
    }
  }, [editMode]);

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

  // Inicializar curva con los colores y talles visibles al expandir un producto
  useEffect(() => {
    setShowCurveBar(false);
    const prod = productos.find((p) => p.id === expandedId);
    if (!prod) {
      setCurveColors([]);
      setCurveSizes([]);
      return;
    }
    const visibleVars = prod.variantes.filter(
      (v) => v.activa !== false || Number(v.stock) > 0
    );
    const cols = Array.from(new Set(visibleVars.map((v) => v.color)));
    const szs = Array.from(new Set(visibleVars.map((v) => v.talle)));
    setCurveColors(cols);
    setCurveSizes(szs);
    setCurveQty(1);
  }, [expandedId, productos]);

  const catObjMap = useMemo(
    () => Object.fromEntries(categorias.map((c) => [c.id, c])),
    [categorias]
  );

  const productCountByCat = useMemo(() => {
    const counts = {};
    for (const p of productos) {
      counts[p.categoria_id] = (counts[p.categoria_id] || 0) + 1;
    }
    return counts;
  }, [productos]);

  const pendingList = useMemo(
    () => Object.values(pendingStocks),
    [pendingStocks]
  );
  const pendingCount = pendingList.length;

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
        if (v.activa === false && Number(v.stock) === 0) continue;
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

  const handleStageStock = (productoId, variant, rawValue) => {
    setStockSavedMsg('');
    const nextVal = Math.max(0, Math.trunc(Number(rawValue) || 0));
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
      setStockError(
        err.message || 'No se pudieron aplicar los ajustes de stock.'
      );
    } finally {
      setSavingStock(false);
    }
  };

  const handleCancelStockChanges = () => {
    setPendingStocks({});
    setStockSavedMsg('');
    setStockError('');
  };

  const handleToggleProductVisibility = async (prod) => {
    if (togglingProdId === prod.id) return;
    setStockError('');
    setTogglingProdId(prod.id);
    try {
      await toggleProductActive(prod.id);
    } catch (err) {
      setStockError(
        err.message || 'No se pudo cambiar la visibilidad de la prenda.'
      );
    } finally {
      setTogglingProdId(null);
    }
  };

  const handleToggleCategoryVisibility = async (cat) => {
    if (togglingCatId === cat.id) return;
    setStockError('');
    setTogglingCatId(cat.id);
    try {
      await toggleCategoryActive(cat.id);
    } catch (err) {
      setStockError(
        err.message || 'No se pudo cambiar la visibilidad de la categoría.'
      );
    } finally {
      setTogglingCatId(null);
    }
  };

  const handleSaveProduct = async (payload) => {
    if (productModalState?.mode === 'edit' && productModalState.product) {
      const updated = await updateProduct(productModalState.product.id, payload);
      setCatalogNotice(`Prenda "${updated?.nombre || payload.nombre}" actualizada correctamente.`);
    } else {
      const created = await createProduct(payload);
      setCatalogNotice(
        `Prenda "${created?.nombre || payload.nombre}" creada con ${
          created?.variantes?.length || 0
        } variantes en stock.`
      );
    }
  };

  const handleSaveCategory = async (payload) => {
    if (categoryModalState?.mode === 'edit' && categoryModalState.category) {
      const updated = await updateCategory(
        categoryModalState.category.id,
        payload
      );
      setCatalogNotice(`Categoría "${updated?.nombre || payload.nombre}" actualizada.`);
    } else {
      const created = await createCategory(payload);
      setCatalogNotice(`Categoría "${created?.nombre || payload.nombre}" creada.`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Encabezado limpio para uso diario */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
      </div>

      {/* Barra de gestión del catálogo (SOLO visible en Modo Editar) */}
      {editMode && (
        <div className="overflow-hidden rounded-lg border-2 border-amber-400 bg-amber-50/70 shadow-xs">
          <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400 text-[#081221]">
                <Pencil className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                  Modo Editar activo
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Creá o editá prendas y categorías, o cambiá su visibilidad sin perder stock ni historial.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={() =>
                  setProductModalState({ mode: 'create', product: null })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1E293B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#111827]"
              >
                <Plus className="h-4 w-4" />
                Nueva Prenda
              </button>

              <button
                type="button"
                onClick={() =>
                  setCategoryModalState({ mode: 'create', category: null })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#1E293B] bg-white px-3.5 py-2 text-xs font-bold text-[#1E293B] transition hover:bg-slate-100"
              >
                <Plus className="h-4 w-4" />
                Nueva Categoría
              </button>

              <button
                type="button"
                onClick={() => setShowCategoriesPanel((prev) => !prev)}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:col-span-1"
              >
                <FolderTree className="h-3.5 w-3.5" />
                Categorías ({categorias.length})
                {showCategoriesPanel ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Panel desplegable de Categorías (Editar nombre + Visible / Oculto, sin eliminar) */}
          {showCategoriesPanel && (
            <div className="border-t border-amber-300/80 bg-white p-3.5 sm:p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Categorías del catálogo
                </h3>
                <span className="text-[11px] text-slate-500">
                  Ocultar retira la categoría de la tienda pública
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categorias.map((cat) => {
                  const count = productCountByCat[cat.id] || 0;
                  const isVisible = cat.activa !== false;
                  return (
                    <div
                      key={cat.id}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 ${
                        isVisible
                          ? 'border-slate-200 bg-white'
                          : 'border-slate-200 bg-slate-50 opacity-80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#111827]">
                            {cat.nombre}
                          </span>
                          {!isVisible && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                              Oculto
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {count} {count === 1 ? 'prenda' : 'prendas'}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryModalState({ mode: 'edit', category: cat })
                          }
                          title={`Editar categoría ${cat.nombre}`}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3 w-3" />
                          Editar
                        </button>

                        <button
                          type="button"
                          disabled={togglingCatId === cat.id}
                          onClick={() => handleToggleCategoryVisibility(cat)}
                          title={
                            isVisible
                              ? 'Ocultar categoría en la tienda pública'
                              : 'Mostrar categoría en la tienda pública'
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                            isVisible
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-slate-300 bg-slate-200 text-slate-700 hover:bg-slate-300'
                          }`}
                        >
                          {isVisible ? (
                            <>
                              <Eye className="h-3 w-3" />
                              Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" />
                              Oculto
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Barra fija de confirmación de cambios de stock pendientes */}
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

      {/* Aviso de catálogo actualizado */}
      {catalogNotice && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            {catalogNotice}
          </span>
          <button
            type="button"
            onClick={() => setCatalogNotice('')}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mensaje de confirmación de stock */}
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
          const activeVariantsForSummary = prod.variantes.filter(
            (v) => v.activa !== false
          );
          const colors = getProductColors(
            activeVariantsForSummary.length > 0
              ? { ...prod, variantes: activeVariantsForSummary }
              : prod
          );
          const firstImg =
            colors.find((c) => c.imagen_url)?.imagen_url ||
            prod.imagenes?.[0]?.url ||
            null;
          const catObj = catObjMap[prod.categoria_id];
          const isCategoryHidden = catObj && catObj.activa === false;
          const prodPendingCount = prod.variantes.filter(
            (v) => pendingStocks[v.id] !== undefined
          ).length;

          return (
            <div
              key={prod.id}
              className={`overflow-hidden rounded-lg border bg-white transition ${
                prod.activo && !isCategoryHidden
                  ? 'border-slate-200'
                  : 'border-slate-200 bg-slate-50/85 opacity-80'
              }`}
            >
              {/* Cabecera del producto */}
              <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
                  onClick={() => setExpandedId(isExpanded ? null : prod.id)}
                >
                  {firstImg ? (
                    <img
                      src={firstImg}
                      alt={prod.nombre}
                      className="h-14 w-12 shrink-0 rounded-sm bg-[#F5F5F5] object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-sm border border-slate-200 bg-[#F5F5F5] text-slate-400">
                      <Package className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[#111827]">
                        {prod.nombre}
                      </span>
                      {prod.codigo && (
                        <span className="rounded-sm bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                          {prod.codigo}
                        </span>
                      )}
                      {!prod.activo && (
                        <span className="rounded-sm bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          Oculto
                        </span>
                      )}
                      {prod.activo && isCategoryHidden && (
                        <span className="rounded-sm bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          Categoría oculta
                        </span>
                      )}
                      {prodPendingCount > 0 && (
                        <span className="rounded-sm bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {prodPendingCount} sin confirmar
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {catObj?.nombre || 'Sin categoría'} · {colors.length}{' '}
                      {colors.length === 1 ? 'color' : 'colores'} ·{' '}
                      {activeVariantsForSummary.length} var. ·{' '}
                      <strong className="text-[#111827]">
                        {totalStock} u. en stock
                      </strong>
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                      Minorista: {formatARS(prod.precio_minorista)}
                      {prod.precio_mayorista
                        ? ` · Mayorista: ${formatARS(prod.precio_mayorista)} (${prod.min_mayorista}+)`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Acciones de la tarjeta */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {editMode && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setProductModalState({ mode: 'edit', product: prod })
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1E293B] transition hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>

                      <button
                        type="button"
                        disabled={togglingProdId === prod.id}
                        onClick={() => handleToggleProductVisibility(prod)}
                        title={
                          prod.activo
                            ? 'Ocultar prenda en la tienda pública'
                            : 'Mostrar prenda en la tienda pública'
                        }
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                          prod.activo
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-slate-300 bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                      >
                        {prod.activo ? (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Oculto
                          </>
                        )}
                      </button>
                    </>
                  )}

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
              {isExpanded &&
                (() => {
                  const displayVariants = prod.variantes.filter(
                    (v) =>
                      v.activa !== false ||
                      Number(v.stock) > 0 ||
                      pendingStocks[v.id] !== undefined
                  );
                  const variantColors = getProductColors({
                    ...prod,
                    variantes: displayVariants,
                  });
                  const uniqueSizes = Array.from(
                    new Set(displayVariants.map((v) => v.talle))
                  );
                  const matchedCount = displayVariants.filter(
                    (v) =>
                      curveColors.includes(v.color) &&
                      curveSizes.includes(v.talle)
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
                                  Colores ({curveColors.length} de{' '}
                                  {variantColors.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCurveColors(
                                      curveColors.length === variantColors.length
                                        ? []
                                        : variantColors.map((c) => c.color)
                                    )
                                  }
                                  className="font-bold text-[#1E293B] hover:underline"
                                >
                                  {curveColors.length === variantColors.length
                                    ? 'Desmarcar todos'
                                    : 'Seleccionar todos'}
                                </button>
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {variantColors.map((c) => {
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
                                  Talles ({curveSizes.length} de{' '}
                                  {uniqueSizes.length})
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
                                onClick={() =>
                                  handleApplyCurveToProduct(prod, 'add')
                                }
                                className="rounded-md bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#111827] disabled:opacity-40"
                              >
                                Sumar +
                                {Math.max(0, Math.trunc(Number(curveQty) || 0))} a{' '}
                                {matchedCount} var.
                              </button>

                              <button
                                type="button"
                                disabled={matchedCount === 0}
                                onClick={() =>
                                  handleApplyCurveToProduct(prod, 'set')
                                }
                                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition hover:bg-slate-100 disabled:opacity-40"
                              >
                                Fijar en{' '}
                                {Math.max(0, Math.trunc(Number(curveQty) || 0))}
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
                              <th className="px-3 py-2.5 text-right">
                                Mayorista
                              </th>
                              <th className="px-4 py-2.5 text-right">Stock</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 bg-white">
                            {displayVariants.map((v) => {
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
                                      : v.activa === false
                                      ? 'bg-slate-50 text-slate-500'
                                      : 'hover:bg-slate-50'
                                  }
                                >
                                  <td className="px-4 py-2.5 font-medium text-[#111827]">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300"
                                        style={{ backgroundColor: v.color_hex }}
                                      />
                                      <span>{v.color}</span>
                                      {v.activa === false && (
                                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                                          Oculto
                                        </span>
                                      )}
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

      {/* Modal Crear / Editar Prenda */}
      {editMode && productModalState && (
        <ProductFormModal
          product={productModalState.product}
          categorias={categorias}
          onOpenNewCategory={() =>
            setCategoryModalState({ mode: 'create', category: null })
          }
          onClose={() => setProductModalState(null)}
          onSave={handleSaveProduct}
        />
      )}

      {/* Modal Crear / Editar Categoría */}
      {editMode && categoryModalState && (
        <CategoryFormModal
          category={categoryModalState.category}
          onClose={() => setCategoryModalState(null)}
          onSave={handleSaveCategory}
        />
      )}
    </div>
  );
}
