import { useState, useEffect } from 'react';
import { X, MessageCircle, PackageCheck, Tag } from 'lucide-react';
import { formatARS, getWhatsAppUrl } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';

export default function ProductDetailModal({
  producto,
  initialColor,
  categoriaNombre,
  onClose,
}) {
  const colors = getProductColors(producto);
  const [selectedColorName, setSelectedColorName] = useState(
    initialColor || colors[0]?.color || ''
  );

  const activeColor =
    colors.find((c) => c.color === selectedColorName) || colors[0];

  const firstAvailableVariant =
    activeColor?.variantes.find((v) => v.stock > 0) ||
    activeColor?.variantes[0];

  const [selectedTalle, setSelectedTalle] = useState(
    firstAvailableVariant?.talle || ''
  );

  // Cuando cambia el color, mantener el talle si tiene stock o elegir el primero disponible
  useEffect(() => {
    if (!activeColor) return;
    const match = activeColor.variantes.find(
      (v) => v.talle === selectedTalle && v.stock > 0
    );
    if (!match) {
      const next =
        activeColor.variantes.find((v) => v.stock > 0) ||
        activeColor.variantes[0];
      setSelectedTalle(next?.talle || '');
    }
  }, [selectedColorName]);

  // Cerrar con Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const activeVariant =
    activeColor?.variantes.find((v) => v.talle === selectedTalle) ||
    activeColor?.variantes[0];

  const hasStock = activeVariant && activeVariant.stock > 0;
  const hasWholesale =
    activeVariant &&
    activeVariant.precio_mayorista > 0 &&
    activeVariant.precio_mayorista < activeVariant.precio_normal;

  const whatsappHref = activeVariant
    ? getWhatsAppUrl({
        producto: `${producto.nombre} (${producto.codigo})`,
        color: activeColor.color,
        talle: activeVariant.talle,
        precio: activeVariant.precio_normal,
      })
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={producto.nombre}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl bg-white shadow-2xl sm:flex-row sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botón cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-sm transition hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Columna Foto */}
        <div className="relative aspect-[4/4] w-full shrink-0 bg-[#F5F5F5] sm:aspect-auto sm:w-1/2">
          <img
            src={activeColor?.imagen_url}
            alt={`${producto.nombre} - ${activeColor?.color}`}
            className="h-full w-full object-cover object-center"
          />
          <span className="absolute bottom-3 left-3 rounded-sm bg-[#111827]/85 px-2.5 py-1 text-xs font-medium text-white">
            Color: {activeColor?.color}
          </span>
        </div>

        {/* Columna Detalles y Selectores */}
        <div className="flex flex-1 flex-col overflow-y-auto p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>{categoriaNombre}</span>
            <span>·</span>
            <span className="font-mono">{producto.codigo}</span>
          </div>

          <h2 className="mt-1 text-xl font-bold text-[#111827] sm:text-2xl">
            {producto.nombre}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {producto.descripcion}
          </p>

          {/* Precios */}
          <div className="mt-4 rounded-md border border-slate-200 bg-[#F5F5F5] p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Precio Minorista
              </span>
              <span className="text-2xl font-extrabold text-[#111827]">
                {formatARS(activeVariant?.precio_normal || 0)}
              </span>
            </div>
            {hasWholesale && (
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E293B]">
                  <Tag className="h-3.5 w-3.5" />
                  Mayorista ({producto.min_mayorista}+ u.)
                </span>
                <span className="text-base font-bold text-[#1E293B]">
                  {formatARS(activeVariant.precio_mayorista)}
                </span>
              </div>
            )}
          </div>

          {/* Selector de Color */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-700">
              <span>Color</span>
              <span className="font-medium normal-case text-slate-500">
                {activeColor?.color}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {colors.map((c) => {
                const isSelected = c.color === activeColor?.color;
                return (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setSelectedColorName(c.color)}
                    className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? 'border-[#1E293B] bg-[#1E293B] text-white'
                        : 'border-slate-300 bg-white text-[#111827] hover:border-slate-400'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/60 shadow-xs"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.color}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selector de Talle */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-700">
              <span>Talle</span>
              {activeVariant && (
                <span className="inline-flex items-center gap-1 font-medium normal-case text-slate-500">
                  <PackageCheck className="h-3.5 w-3.5" />
                  {activeVariant.stock > 0
                    ? `${activeVariant.stock} disponibles`
                    : 'Sin stock'}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {activeColor?.variantes.map((v) => {
                const isSelected = v.talle === selectedTalle;
                const disabled = v.stock <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedTalle(v.talle)}
                    className={`flex h-10 min-w-11 items-center justify-center rounded-md border px-2.5 text-sm font-semibold transition ${
                      disabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                        : isSelected
                        ? 'border-[#111827] bg-[#111827] text-white'
                        : 'border-slate-300 bg-white text-[#111827] hover:border-[#1E293B]'
                    }`}
                  >
                    {v.talle}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botón Consultar por WhatsApp (único acento verde) */}
          <div className="mt-6 pt-2">
            {hasStock ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#15803D]"
              >
                <MessageCircle className="h-5 w-5" />
                Consultar por WhatsApp
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-slate-200 px-4 py-3 text-sm font-semibold text-slate-500"
              >
                Sin stock en este talle
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Se abrirá WhatsApp con el producto, color y talle seleccionados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
