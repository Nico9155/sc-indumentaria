import { useState } from 'react';
import { formatARS } from '../../utils/format';
import {
  getProductColors,
  getAvailableSizesForColor,
  getProductPricing,
} from '../../utils/productHelpers';

export default function ProductCard({ producto, categoriaNombre, onSelect }) {
  const colors = getProductColors(producto);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const activeColor = colors[selectedColorIdx] || colors[0];
  const availableSizes = getAvailableSizesForColor(activeColor);
  const { precio_normal, precio_mayorista, tiene_mayorista } =
    getProductPricing(producto);

  const extraColorsCount = colors.length > 1 ? colors.length - 1 : 0;

  return (
    <article
      onClick={() => onSelect(producto, activeColor?.color)}
      className="group flex flex-col cursor-pointer bg-white"
    >
      {/* Foto vertical grande sobre fondo gris muy claro (#F5F5F5) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-[#F5F5F5]">
        {activeColor?.imagen_url ? (
          <img
            src={activeColor.imagen_url}
            alt={`${producto.nombre} - ${activeColor.color}`}
            loading="lazy"
            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
            Sin imagen
          </div>
        )}

        {/* Etiqueta superior discreta de Mayorista */}
        {tiene_mayorista && (
          <span className="absolute left-2 top-2 rounded-sm bg-[#1E293B]/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow-xs">
            Mayorista
          </span>
        )}

        {/* Cuadraditos pequeños de talles disponibles sobre la base de la foto */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/25 to-transparent px-2 pb-2 pt-6">
          <div className="flex flex-wrap gap-1">
            {availableSizes.length > 0 ? (
              availableSizes.map((talle) => (
                <span
                  key={talle}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-[2px] bg-white/95 px-1 text-[10px] font-semibold text-[#111827] shadow-xs"
                >
                  {talle}
                </span>
              ))
            ) : (
              <span className="inline-flex h-5 items-center rounded-[2px] bg-[#111827]/85 px-1.5 text-[10px] font-medium text-white">
                Sin stock
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Información del producto */}
      <div className="flex flex-1 flex-col pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {categoriaNombre}
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {producto.codigo}
          </span>
        </div>

        <h3 className="mt-0.5 text-sm font-semibold leading-snug text-[#111827] group-hover:text-[#1E293B] sm:text-[15px]">
          {producto.nombre}
        </h3>

        {/* Precio normal */}
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-base font-bold tracking-tight text-[#111827] sm:text-lg">
            {formatARS(precio_normal)}
          </span>
        </div>

        {/* Etiqueta clara de descuento por cantidad / mayorista */}
        {tiene_mayorista && (
          <p className="mt-0.5 text-[11px] font-medium text-[#1E293B]">
            Desc. por cantidad:{' '}
            <span className="font-semibold">{formatARS(precio_mayorista)}</span>{' '}
            <span className="text-slate-500">({producto.min_mayorista}+ u.)</span>
          </p>
        )}

        {/* Circulitos y texto de colores disponibles */}
        <div
          className="mt-2.5 flex items-center gap-1.5 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1">
            {colors.map((c, idx) => {
              const isSelected = idx === selectedColorIdx;
              return (
                <button
                  key={c.color}
                  type="button"
                  title={c.color}
                  aria-label={`Ver color ${c.color}`}
                  onClick={() => setSelectedColorIdx(idx)}
                  className={`h-4 w-4 rounded-full border transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#1E293B] ring-offset-1 border-white'
                      : 'border-slate-300 hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500">
            {extraColorsCount > 0
              ? `+${extraColorsCount} ${extraColorsCount === 1 ? 'color' : 'colores'}`
              : activeColor?.color}
          </span>
        </div>
      </div>
    </article>
  );
}
