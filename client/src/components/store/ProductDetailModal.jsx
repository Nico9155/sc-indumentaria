import { useState, useEffect, useMemo } from 'react';
import {
  X,
  MessageCircle,
  PackageCheck,
  Clock,
  Tag,
  Ruler,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatARS, getWhatsAppUrl } from '../../utils/format';
import { getProductColors } from '../../utils/productHelpers';

export default function ProductDetailModal({
  producto,
  initialColor,
  categoriaNombre,
  onClose,
}) {
  const colors = useMemo(() => getProductColors(producto), [producto]);

  // Galería: todas las fotos de colores + imagen de tabla de medidas al final (si tiene)
  const gallerySlides = useMemo(() => {
    const slides = colors.map((c) => ({
      type: 'color',
      key: `color-${c.color}`,
      label: c.color,
      colorName: c.color,
      hex: c.hex,
      url: c.imagen_url,
    }));
    if (producto.tabla_medidas_url) {
      slides.push({
        type: 'medidas',
        key: 'tabla-medidas',
        label: 'Medidas',
        colorName: null,
        url: producto.tabla_medidas_url,
      });
    }
    return slides;
  }, [colors, producto.tabla_medidas_url]);

  const initialColorName = initialColor || colors[0]?.color || '';
  const initialSlideIdx = Math.max(
    0,
    gallerySlides.findIndex(
      (s) => s.type === 'color' && s.colorName === initialColorName
    )
  );

  const [selectedColorName, setSelectedColorName] = useState(initialColorName);
  const [activeSlideIdx, setActiveSlideIdx] = useState(initialSlideIdx);

  const activeColor =
    colors.find((c) => c.color === selectedColorName) || colors[0];
  const activeSlide = gallerySlides[activeSlideIdx] || gallerySlides[0];

  const [selectedTalle, setSelectedTalle] = useState(
    activeColor?.variantes[0]?.talle || ''
  );

  // Al cambiar de color, mantener el talle si existe en ese color
  useEffect(() => {
    if (!activeColor) return;
    const match = activeColor.variantes.find((v) => v.talle === selectedTalle);
    if (!match) {
      setSelectedTalle(activeColor.variantes[0]?.talle || '');
    }
  }, [selectedColorName]);

  // Cerrar con Escape y navegar con flechas del teclado
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSelectColor = (colorName) => {
    setSelectedColorName(colorName);
    const idx = gallerySlides.findIndex(
      (s) => s.type === 'color' && s.colorName === colorName
    );
    if (idx !== -1) setActiveSlideIdx(idx);
  };

  const handleSelectSlide = (idx) => {
    const safeIdx =
      ((idx % gallerySlides.length) + gallerySlides.length) %
      gallerySlides.length;
    setActiveSlideIdx(safeIdx);
    const slide = gallerySlides[safeIdx];
    // Si es una foto de color, sincronizamos el color elegido; si es "Medidas", mantenemos el color actual
    if (slide && slide.type === 'color' && slide.colorName) {
      setSelectedColorName(slide.colorName);
    }
  };

  const activeVariant =
    activeColor?.variantes.find((v) => v.talle === selectedTalle) ||
    activeColor?.variantes[0];

  const inStock = activeVariant && activeVariant.stock > 0;
  const hasWholesale =
    activeVariant &&
    activeVariant.precio_mayorista > 0 &&
    activeVariant.precio_mayorista < activeVariant.precio_normal;

  const whatsappHref = activeVariant
    ? getWhatsAppUrl({
        producto: producto.nombre,
        color: activeColor.color,
        talle: activeVariant.talle,
        precio: activeVariant.precio_normal,
        esPorPedido: !inStock,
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
        className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-xl bg-white shadow-2xl sm:flex-row sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botón cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#111827] shadow-sm transition hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Columna Galería de Fotos (object-contain sin recortes) */}
        <div className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-[#F7F7F7] sm:w-1/2 sm:border-b-0 sm:border-r">
          <div className="relative flex aspect-square w-full items-center justify-center bg-white p-4 sm:aspect-auto sm:min-h-[380px] sm:flex-1 sm:p-5">
            {activeSlide?.url ? (
              <img
                src={activeSlide.url}
                alt={
                  activeSlide.type === 'medidas'
                    ? `Tabla de medidas - ${producto.nombre}`
                    : `${producto.nombre} - ${activeSlide.label}`
                }
                loading="lazy"
                className="max-h-full max-w-full object-contain object-center"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                <span
                  className="h-10 w-10 rounded-full border border-slate-300 shadow-xs"
                  style={{ backgroundColor: activeSlide?.hex || '#1E293B' }}
                />
                <span>Sin imagen cargada</span>
              </div>
            )}

            {/* Etiqueta inferior izquierda */}
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-sm bg-[#111827]/85 px-2.5 py-1 text-xs font-medium text-white">
              {activeSlide?.type === 'medidas' ? (
                <>
                  <Ruler className="h-3.5 w-3.5" />
                  Tabla de medidas
                </>
              ) : (
                <>Color: {activeSlide?.label}</>
              )}
            </span>

            {/* Flechas anterior / siguiente */}
            {gallerySlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectSlide(activeSlideIdx - 1)}
                  aria-label="Foto anterior"
                  className="absolute left-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-[#111827] shadow-sm transition hover:bg-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSlide(activeSlideIdx + 1)}
                  aria-label="Foto siguiente"
                  className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-[#111827] shadow-sm transition hover:bg-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Tira de miniaturas (colores + Medidas al final) */}
          {gallerySlides.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-200 bg-[#F5F5F5] px-3 py-2.5">
              {gallerySlides.map((slide, idx) => {
                const isActive = idx === activeSlideIdx;
                const isMedidas = slide.type === 'medidas';
                return (
                  <button
                    key={slide.key}
                    type="button"
                    onClick={() => handleSelectSlide(idx)}
                    title={isMedidas ? 'Tabla de medidas' : slide.label}
                    className={`relative flex h-14 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border bg-white p-1 transition ${
                      isActive
                        ? 'border-[#1E293B] ring-2 ring-[#1E293B]/30'
                        : 'border-slate-200 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {slide.url ? (
                      <img
                        src={slide.url}
                        alt={slide.label}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span
                        className="h-6 w-6 rounded-full border border-slate-300"
                        style={{ backgroundColor: slide.hex || '#1E293B' }}
                      />
                    )}
                    {isMedidas && (
                      <span className="absolute inset-x-0 bottom-0 bg-[#1E293B]/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-wider text-white">
                        Medidas
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Columna Detalles y Selectores */}
        <div className="flex flex-1 flex-col overflow-y-auto p-5 sm:p-6">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {categoriaNombre}
          </span>

          <h2 className="mt-1 text-xl font-bold text-[#111827] sm:text-2xl">
            {producto.nombre}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {producto.descripcion}
          </p>

          {/* Puntos destacados / badges */}
          {producto.destacados && producto.destacados.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {producto.destacados.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-sm bg-[#F5F5F5] px-2 py-1 text-[11px] font-medium text-[#1E293B]"
                >
                  <Check className="h-3 w-3 shrink-0 text-[#1E293B]" />
                  {item}
                </span>
              ))}
            </div>
          )}

          {/* Precios (nunca mostrar costo al público) */}
          <div className="mt-4 rounded-md border border-slate-200 bg-[#F5F5F5] p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Precio Minorista
              </span>
              <span className="text-2xl font-extrabold text-[#111827]">
                {formatARS(activeVariant?.precio_normal || 0)}
              </span>
            </div>
            {producto.nota_precio && (
              <p className="mt-1 text-right text-[11px] font-medium text-slate-600">
                {producto.nota_precio}
              </p>
            )}
            {hasWholesale && (
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E293B]">
                  <Tag className="h-3.5 w-3.5" />
                  Mayorista llevando {producto.min_mayorista}+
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
                    onClick={() => handleSelectColor(c.color)}
                    className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? 'border-[#1E293B] bg-[#1E293B] text-white'
                        : 'border-slate-300 bg-white text-[#111827] hover:border-slate-400'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-slate-300 shadow-xs"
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
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
              <span>Talle</span>
              {producto.tabla_medidas_url && (
                <span className="text-[11px] font-normal normal-case text-slate-500">
                  Ver medidas en la última foto
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeColor?.variantes.map((v) => {
                const isSelected = v.talle === selectedTalle;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedTalle(v.talle)}
                    className={`flex h-9 min-w-10 items-center justify-center rounded-md border px-2.5 text-xs font-semibold transition sm:text-sm ${
                      isSelected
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

          {/* Estado de disponibilidad */}
          <div className="mt-4">
            {inStock ? (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#111827]">
                <PackageCheck className="h-4 w-4 text-[#1E293B]" />
                En stock (Entrega inmediata · {activeVariant.stock} disp.)
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#1E293B]">
                <Clock className="h-4 w-4 text-[#1E293B]" />
                Disponible por pedido
              </div>
            )}
          </div>

          {/* Botón Consultar/Encargar por WhatsApp (siempre habilitado) */}
          <div className="mt-5 pt-1">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#15803D]"
            >
              <MessageCircle className="h-5 w-5" />
              {inStock
                ? 'Comprar por WhatsApp'
                : 'Consultar / Encargar por WhatsApp'}
            </a>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              {inStock
                ? 'Se abrirá WhatsApp con tu selección para coordinar la entrega.'
                : 'Trabajamos por pedido: se abrirá WhatsApp con tu consulta prearmada.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
