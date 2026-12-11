import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  X,
  ShieldCheck,
  Layers,
  Instagram,
  User,
  LayoutDashboard,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/store/ProductCard';
import ProductDetailModal from '../components/store/ProductDetailModal';

const INSTAGRAM_URL = 'https://www.instagram.com/sc.indumentaria.ar/';

export default function CatalogPage() {
  const {
    categorias,
    productos,
    catalogLoading,
    catalogError,
    fetchPublicCatalog,
    adminUser,
  } = useStore();
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState(null); // { producto, initialColor }

  const activeCategories = useMemo(
    () => categorias.filter((c) => c.activa !== false),
    [categorias]
  );

  const activeCategoryIds = useMemo(
    () => new Set(activeCategories.map((c) => c.id)),
    [activeCategories]
  );

  const categoryMap = useMemo(() => {
    const map = {};
    activeCategories.forEach((c) => {
      map[c.id] = c.nombre;
    });
    return map;
  }, [activeCategories]);

  const activeProducts = useMemo(() => {
    return productos
      .filter((p) => p.activo && activeCategoryIds.has(p.categoria_id))
      .map((p) => {
        const hasInactiveVariants = p.variantes?.some((v) => v.activa === false);
        if (!hasInactiveVariants) return p;
        return {
          ...p,
          variantes: p.variantes.filter((v) => v.activa !== false),
        };
      })
      .filter((p) => p.variantes && p.variantes.length > 0);
  }, [productos, activeCategoryIds]);

  // Mostrar en el catálogo público solo las categorías activas con al menos 1 producto visible
  const visibleCategories = useMemo(() => {
    const usedCatIds = new Set(activeProducts.map((p) => p.categoria_id));
    return activeCategories.filter((c) => usedCatIds.has(c.id));
  }, [activeCategories, activeProducts]);

  const effectiveCategoryId = useMemo(() => {
    if (selectedCategoryId === 'all') return 'all';
    return visibleCategories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : 'all';
  }, [selectedCategoryId, visibleCategories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchesCat =
        effectiveCategoryId === 'all' || p.categoria_id === effectiveCategoryId;
      if (!matchesCat) return false;
      if (!q) return true;
      const catName = (categoryMap[p.categoria_id] || '').toLowerCase();
      const tagsMatch = Array.isArray(p.destacados)
        ? p.destacados.some((t) => String(t).toLowerCase().includes(q))
        : false;
      return (
        p.nombre.toLowerCase().includes(q) ||
        catName.includes(q) ||
        (p.descripcion || '').toLowerCase().includes(q) ||
        tagsMatch
      );
    });
  }, [activeProducts, effectiveCategoryId, searchQuery, categoryMap]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#111827]">
      {/* Barra superior sobria */}
      <div className="bg-[#1E293B] px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-slate-200">
        INDUMENTARIA CLÁSICA Y DE TRABAJO · VENTAS POR MENOR Y MAYOR
      </div>

      {/* Header Principal con Logo oficial + Buscador + Ingresar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-2xs">
        <div className="bg-[#081221] text-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            {/* Logo + acciones rápidas en móvil */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId('all');
                  setSearchQuery('');
                }}
                className="flex items-center focus:outline-none"
                aria-label="Inicio SC Indumentaria"
              >
                <img
                  src="/logo.jpeg"
                  alt="SC Indumentaria - Clásica y de Trabajo"
                  className="h-11 w-44 object-cover object-center sm:h-12 sm:w-52"
                />
              </button>

              {/* Acciones en móvil (Instagram + Ingresar) */}
              <div className="flex items-center gap-1.5 sm:hidden">
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram @sc.indumentaria.ar"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <Instagram className="h-4 w-4" />
                </a>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  {adminUser ? (
                    <>
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Panel
                    </>
                  ) : (
                    <>
                      <User className="h-3.5 w-3.5" />
                      Ingresar
                    </>
                  )}
                </Link>
              </div>
            </div>

            {/* Buscador + Instagram + Ingresar en escritorio */}
            <div className="flex w-full items-center gap-2.5 sm:max-w-xl sm:justify-end">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar prenda (ej. Cargo, Chomba, Buzo)..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900/80 py-2 pl-9 pr-8 text-sm text-white placeholder:text-slate-400 focus:border-slate-400 focus:bg-slate-900 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram @sc.indumentaria.ar"
                className="hidden shrink-0 items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white sm:inline-flex"
              >
                <Instagram className="h-4 w-4" />
                <span className="hidden lg:inline">@sc.indumentaria.ar</span>
              </a>

              <Link
                to="/admin"
                className="hidden shrink-0 items-center gap-1.5 rounded-md border border-slate-600 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 sm:inline-flex"
              >
                {adminUser ? (
                  <>
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Panel
                  </>
                ) : (
                  <>
                    <User className="h-3.5 w-3.5" />
                    Ingresar
                  </>
                )}
              </Link>
            </div>
          </div>
        </div>

        {/* Filtros por Categoría */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav
            aria-label="Categorías"
            className="flex items-center gap-1 overflow-x-auto py-2.5 sm:gap-2"
          >
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition sm:text-[13px] ${
                effectiveCategoryId === 'all'
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-[#F5F5F5] text-slate-700 hover:bg-slate-200'
              }`}
            >
              Todos
            </button>
            {visibleCategories.map((cat) => {
              const isActive = effectiveCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition sm:text-[13px] ${
                    isActive
                      ? 'bg-[#1E293B] text-white'
                      : 'bg-[#F5F5F5] text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat.nombre}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Catálogo directo */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide text-[#111827] sm:text-lg">
              {effectiveCategoryId === 'all'
                ? 'Catálogo Completo'
                : categoryMap[effectiveCategoryId]}
            </h1>
            <p className="text-xs text-slate-500">
              Tocá cualquier artículo para ver colores, tabla de talles y
              consultar por WhatsApp.
            </p>
          </div>
          <span className="hidden text-xs font-medium text-slate-500 sm:inline">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'producto' : 'productos'}
          </span>
        </div>

        {catalogLoading ? (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="animate-pulse space-y-2.5">
                <div className="aspect-[3/4] w-full rounded-sm bg-slate-100" />
                <div className="h-3 w-1/3 rounded bg-slate-100" />
                <div className="h-4 w-3/4 rounded bg-slate-200" />
                <div className="h-5 w-1/2 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : catalogError ? (
          <div className="rounded-lg border border-red-200 bg-red-50/70 py-14 text-center">
            <p className="text-sm font-semibold text-red-800">
              No pudimos conectar con el catálogo en este momento.
            </p>
            <p className="mt-1 text-xs text-red-600">{catalogError}</p>
            <button
              type="button"
              onClick={fetchPublicCatalog}
              className="mt-4 rounded-md bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#111827]"
            >
              Reintentar conexión
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-[#F5F5F5] py-16 text-center">
            <p className="text-sm font-semibold text-[#111827]">
              No encontramos artículos con ese criterio.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Probá limpiando el buscador o seleccionando otra categoría.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-md bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#111827]"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4">
            {filteredProducts.map((producto, index) => (
              <ProductCard
                key={producto.id}
                producto={producto}
                categoriaNombre={categoryMap[producto.categoria_id] || ''}
                priority={index < 4}
                onSelect={(prod, colorName) =>
                  setModalState({ producto: prod, initialColor: colorName })
                }
              />
            ))}
          </div>
        )}

        {/* Franja informativa sobria */}
        <section className="mt-12 grid grid-cols-1 gap-4 border-t border-slate-200 pt-8 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-md bg-[#F5F5F5] p-4">
            <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#1E293B]" />
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                Precios Mayoristas y Empresas
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Descuentos por cantidad a partir de 5 o 10 unidades según el
                artículo. Consultanos por uniformes para equipos y talleres.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-md bg-[#F5F5F5] p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1E293B]" />
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                Calidad Clásica y Resistente
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Confección en algodón peinado, piqué, frisa y gabardina de 8 oz
                pensada para durar jornada tras jornada.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer con Instagram @sc.indumentaria.ar y candado discreto al final */}
      <footer className="mt-8 border-t border-slate-200 bg-[#F5F5F5]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <span>
              <span className="font-bold tracking-wider text-[#111827]">
                SC INDUMENTARIA
              </span>{' '}
              · Indumentaria Clásica y de Trabajo
            </span>
          </div>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E293B] transition hover:text-[#111827]"
          >
            <Instagram className="h-4 w-4" />
            @sc.indumentaria.ar
          </a>
        </div>
      </footer>

      {/* Modal de Detalle */}
      {modalState && (
        <ProductDetailModal
          producto={modalState.producto}
          initialColor={modalState.initialColor}
          categoriaNombre={categoryMap[modalState.producto.categoria_id] || ''}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  );
}
