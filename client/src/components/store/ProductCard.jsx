import { useState } from 'react';
import { formatARS } from '../../utils/format';
import {
  getProductColors,
  getProductPricing,
  getTotalStock,
} from '../../utils/productHelpers';

export default function ProductCard({
  producto,
  categoriaNombre,
  onSelect,
  priority = false,
}) {
  const colors = getProductColors(producto);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const activeColor = colors[selectedColorIdx] || colors[0];
  const allSizes = activeColor
    ? activeColor.variantes.map((v) => v.talle)
    : [];
  const { precio_normal, precio_mayorista, tiene_mayorista } =
    getProductPricing(producto);

  const totalStock = getTotalStock(producto);
  const extraColorsCount = colors.length > 1 ? colors.length - 1 : 0;

  return (
    <article
      onClick={() => onSelect(producto, activeColor?.color)}
      className="group flex cursor-pointer flex-col bg-white"
    >
      {/* Contenedor limpio con object-contain para mostrar la prenda entera sin recortes */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-sm border border-slate-100 bg-[#F7F7F7] p-3 pb-10 sm:p-4 sm:pb-11">
        {activeColor?.imagen_url ? (
          <img
            src={activeColor.imagen_url}
            alt={`${producto.nombre} - ${activeColor.color}`}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
            Sin imagen
          </div>
        )}

        {/* Etiqueta superior de disponibilidad */}
        <span
          className={`absolute left-2 top-2 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shadow-xs ${
            totalStock > 0
              ? 'bg-[#111827]/90 text-white'
              : 'border border-slate-200 bg-white/95 text-[#1E293B]'
          }`}
        >
          {totalStock > 0 ? 'En stock' : 'Por pedido'}
        </span>

        {/* Talles disponibles sobre la base del contenedor */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/10 to-transparent px-2 pb-2 pt-3">
          <div className="flex flex-wrap gap-1">
            {allSizes.length > 8 ? (
              <span className="inline-flex h-5 items-center rounded-[2px] border border-slate-200 bg-white/95 px-2 text-[10px] font-semibold text-[#111827] shadow-xs">
                Talles {allSizes[0]} al {allSizes[allSizes.length - 1]}
              </span>
            ) : (
              allSizes.map((talle) => (
                <span
                  key={talle}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-[2px] border border-slate-200 bg-white/95 px-1 text-[10px] font-semibold text-[#111827] shadow-xs"
                >
                  {talle}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Información del producto */}
      <div className="flex flex-1 flex-col pt-2.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {categoriaNombre}
        </span>

        <h3 className="mt-0.5 text-sm font-semibold leading-snug text-[#111827] group-hover:text-[#1E293B] sm:text-[15px]">
          {producto.nombre}
        </h3>

        {/* Precio minorista */}
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-base font-bold tracking-tight text-[#111827] sm:text-lg">
            {formatARS(precio_normal)}
          </span>
        </div>

        {/* Badge visible de Precio Mayorista o nota de precio */}
        {tiene_mayorista ? (
          <div className="mt-1 inline-flex w-fit items-center rounded-sm bg-[#1E293B]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E293B]">
            Mayorista: {formatARS(precio_mayorista)} llevando{' '}
            {producto.min_mayorista}+
          </div>
        ) : producto.nota_precio ? (
          <p className="mt-1 text-[11px] font-medium text-slate-600">
            {producto.nota_precio}
          </p>
        ) : null}

        {/* Circulitos y texto de colores disponibles */}
        <div
          className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-1">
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
                      ? 'border-white ring-2 ring-[#1E293B] ring-offset-1'
                      : 'border-slate-300 hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500">
            {extraColorsCount > 0
              ? `+${extraColorsCount} ${
                  extraColorsCount === 1 ? 'color' : 'colores'
                }`
              : activeColor?.color}
          </span>
        </div>
      </div>
    </article>
  );
}
