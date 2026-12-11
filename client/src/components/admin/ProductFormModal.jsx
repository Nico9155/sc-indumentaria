import { useState, useMemo, useEffect } from 'react';
import {
  X,
  Plus,
  Eye,
  EyeOff,
  Star,
  Tag,
  Image as ImageIcon,
  Info,
  Trash2,
} from 'lucide-react';

const COLOR_HEX_SUGGESTIONS = [
  ['azul marino', '#1E293B'],
  ['azul francia', '#1D4ED8'],
  ['azul', '#1E3A8A'],
  ['negro', '#111827'],
  ['blanco', '#F8FAFC'],
  ['gris melange', '#9CA3AF'],
  ['gris', '#6B7280'],
  ['rojo', '#B91C1C'],
  ['bordo', '#7F1D1D'],
  ['verde oscuro', '#14532D'],
  ['verde lima', '#65A30D'],
  ['verde oliva', '#4B553A'],
  ['verde militar', '#4B553A'],
  ['verde', '#1F4D36'],
  ['beige', '#C2B299'],
  ['arena', '#C2B299'],
  ['caqui', '#C2B299'],
  ['marron', '#78350F'],
  ['naranja', '#EA580C'],
  ['amarillo', '#EAB308'],
  ['celeste', '#38BDF8'],
  ['rosa', '#F472B6'],
  ['violeta', '#7C3AED'],
];

function guessHexFromName(name) {
  const normalized = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!normalized) return null;
  for (const [key, hex] of COLOR_HEX_SUGGESTIONS) {
    if (normalized === key || normalized.includes(key)) {
      return hex;
    }
  }
  return null;
}

const SIZE_PRESETS = [
  {
    label: 'XS a 4XL',
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
  },
  {
    label: 'S a XXL',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
  },
  {
    label: '38 a 60',
    sizes: ['38', '40', '42', '44', '46', '48', '50', '52', '54', '56', '58', '60'],
  },
  {
    label: 'Calzado (38 a 45)',
    sizes: ['38', '39', '40', '41', '42', '43', '44', '45'],
  },
  {
    label: 'Talle único',
    sizes: ['Talle único'],
  },
];

function buildInitialColors(product) {
  if (!product) {
    return [
      {
        uid: 'new-color-0',
        color: 'Negro',
        original_color: null,
        color_hex: '#111827',
        hexTouched: false,
        imagen_url: '',
        es_principal: true,
        activa: true,
        totalStock: 0,
        isExisting: false,
      },
    ];
  }

  const images = Array.isArray(product.imagenes) ? product.imagenes : [];
  const variants = Array.isArray(product.variantes) ? product.variantes : [];

  const imgByColorKey = new Map();
  let unassignedImg = null;
  for (const img of images) {
    if (img.color) {
      const k = img.color.trim().toLowerCase();
      if (!imgByColorKey.has(k)) {
        imgByColorKey.set(k, img);
      }
    } else if (!unassignedImg) {
      unassignedImg = img;
    }
  }

  const variantsByColorKey = new Map();
  const colorDisplayNames = new Map();

  // Primero respetar el orden de producto_imagenes
  for (const img of images) {
    if (img.color) {
      const k = img.color.trim().toLowerCase();
      if (!colorDisplayNames.has(k)) {
        colorDisplayNames.set(k, img.color.trim());
        variantsByColorKey.set(k, []);
      }
    }
  }

  // Luego completar con cualquier color presente en producto_variantes
  for (const v of variants) {
    const k = String(v.color || '').trim().toLowerCase();
    if (!k) continue;
    if (!colorDisplayNames.has(k)) {
      colorDisplayNames.set(k, String(v.color).trim());
      variantsByColorKey.set(k, []);
    }
    variantsByColorKey.get(k).push(v);
  }

  const list = [];
  let idx = 0;
  for (const [k, colorName] of colorDisplayNames.entries()) {
    const vars = variantsByColorKey.get(k) || [];
    const ownImg =
      imgByColorKey.get(k) || (idx === 0 ? unassignedImg : null) || null;
    const totalStock = vars.reduce((acc, vr) => acc + (Number(vr.stock) || 0), 0);
    const isActiva =
      vars.length > 0 ? vars.some((vr) => vr.activa !== false) : true;

    list.push({
      uid: `existing-color-${idx}-${k}`,
      color: colorName,
      original_color: colorName,
      color_hex:
        ownImg?.color_hex ||
        vars[0]?.color_hex ||
        guessHexFromName(colorName) ||
        '#1E293B',
      hexTouched: true,
      imagen_url: ownImg?.url || '',
      es_principal: Boolean(ownImg?.es_principal),
      activa: isActiva,
      totalStock,
      isExisting: vars.length > 0,
    });
    idx += 1;
  }

  if (list.length > 0 && !list.some((c) => c.es_principal)) {
    list[0].es_principal = true;
  }

  return list.length > 0
    ? list
    : [
        {
          uid: 'new-color-0',
          color: 'Negro',
          original_color: null,
          color_hex: '#111827',
          hexTouched: false,
          imagen_url: '',
          es_principal: true,
          activa: true,
          totalStock: 0,
          isExisting: false,
        },
      ];
}

function buildInitialSizes(product) {
  if (!product || !Array.isArray(product.variantes) || product.variantes.length === 0) {
    return [];
  }

  const variants = product.variantes;
  const anyActiveInProduct = variants.some((v) => v.activa !== false);
  const byKey = new Map();

  for (const v of variants) {
    const clean = String(v.talle || '').trim();
    if (!clean) continue;
    const k = clean.toLowerCase();
    if (!byKey.has(k)) {
      byKey.set(k, {
        talle: clean,
        original_talle: clean,
        vars: [],
      });
    }
    byKey.get(k).vars.push(v);
  }

  return Array.from(byKey.values()).map((entry) => ({
    talle: entry.talle,
    original_talle: entry.original_talle,
    activa: anyActiveInProduct
      ? entry.vars.some((vr) => vr.activa !== false)
      : true,
    totalStock: entry.vars.reduce((acc, vr) => acc + (Number(vr.stock) || 0), 0),
    isExisting: true,
  }));
}

export default function ProductFormModal({
  product = null,
  categorias = [],
  onOpenNewCategory,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(product?.id);

  const [activo, setActivo] = useState(
    typeof product?.activo === 'boolean' ? product.activo : true
  );
  const [nombre, setNombre] = useState(product?.nombre || '');
  const [codigo, setCodigo] = useState(product?.codigo || '');
  const [categoriaId, setCategoriaId] = useState(
    product?.categoria_id || categorias[0]?.id || ''
  );
  const [descripcion, setDescripcion] = useState(product?.descripcion || '');

  // Tags / Destacados
  const [destacados, setDestacados] = useState(() =>
    Array.isArray(product?.destacados) ? [...product.destacados] : []
  );
  const [tagDraft, setTagDraft] = useState('');

  // Precios
  const [precioCosto, setPrecioCosto] = useState(
    product?.precio_costo !== undefined ? String(product.precio_costo) : '0'
  );
  const [precioMinorista, setPrecioMinorista] = useState(
    product?.precio_minorista !== undefined ? String(product.precio_minorista) : ''
  );
  const [precioMayorista, setPrecioMayorista] = useState(
    product?.precio_mayorista !== null && product?.precio_mayorista !== undefined
      ? String(product.precio_mayorista)
      : ''
  );
  const [minMayorista, setMinMayorista] = useState(
    product?.min_mayorista !== undefined && Number(product.min_mayorista) > 0
      ? String(product.min_mayorista)
      : '5'
  );
  const [notaPrecio, setNotaPrecio] = useState(product?.nota_precio || '');
  const [tablaMedidasUrl, setTablaMedidasUrl] = useState(
    product?.tabla_medidas_url || ''
  );

  // Colores y Talles
  const [colores, setColores] = useState(() => buildInitialColors(product));
  const [talles, setTalles] = useState(() => buildInitialSizes(product));
  const [talleDraft, setTalleDraft] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Si se crea una nueva categoría desde el atajo, seleccionarla si no había una válida
  useEffect(() => {
    if (
      categorias.length > 0 &&
      !categorias.some((c) => c.id === Number(categoriaId))
    ) {
      setCategoriaId(categorias[0].id);
    }
  }, [categorias, categoriaId]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  // Conjunto de combinaciones existentes en la BD para calcular cuántas nuevas se generarán con stock 0
  const existingPairSet = useMemo(() => {
    const set = new Set();
    if (!product?.variantes) return set;
    for (const v of product.variantes) {
      const ck = String(v.color || '').trim().toLowerCase();
      const tk = String(v.talle || '').trim().toLowerCase();
      if (ck && tk) set.add(`${ck}::${tk}`);
    }
    return set;
  }, [product]);

  const matrixSummary = useMemo(() => {
    const validColors = colores.filter((c) => c.color.trim());
    const validSizes = talles.filter((t) => t.talle.trim());
    const activeColorsCount = validColors.filter((c) => c.activa).length;
    const activeSizesCount = validSizes.filter((t) => t.activa).length;

    let newCombinations = 0;
    for (const c of validColors) {
      const refColor = (c.original_color || c.color).trim().toLowerCase();
      for (const t of validSizes) {
        const refTalle = (t.original_talle || t.talle).trim().toLowerCase();
        if (!existingPairSet.has(`${refColor}::${refTalle}`)) {
          newCombinations += 1;
        }
      }
    }

    return {
      totalCombinations: validColors.length * validSizes.length,
      activeCombinations: activeColorsCount * activeSizesCount,
      activeColorsCount,
      activeSizesCount,
      newCombinations,
    };
  }, [colores, talles, existingPairSet]);

  // --- Handlers Tags ---
  const handleAddTagsFromInput = () => {
    const parts = tagDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setDestacados((prev) => {
      const existingLower = new Set(prev.map((x) => x.toLowerCase()));
      const next = [...prev];
      for (const p of parts) {
        if (!existingLower.has(p.toLowerCase())) {
          existingLower.add(p.toLowerCase());
          next.push(p);
        }
      }
      return next;
    });
    setTagDraft('');
  };

  const handleRemoveTag = (idx) => {
    setDestacados((prev) => prev.filter((_, i) => i !== idx));
  };

  // --- Handlers Colores ---
  const handleAddColor = () => {
    setColores((prev) => [
      ...prev,
      {
        uid: `new-color-${Date.now()}-${prev.length}`,
        color: '',
        original_color: null,
        color_hex: '#1E293B',
        hexTouched: false,
        imagen_url: '',
        es_principal: prev.length === 0,
        activa: true,
        totalStock: 0,
        isExisting: false,
      },
    ]);
  };

  const handleColorFieldChange = (uid, field, value) => {
    setColores((prev) =>
      prev.map((c) => {
        if (c.uid !== uid) return c;
        if (field === 'color') {
          const guessed = !c.hexTouched ? guessHexFromName(value) : null;
          return {
            ...c,
            color: value,
            ...(guessed ? { color_hex: guessed } : {}),
          };
        }
        if (field === 'color_hex') {
          return { ...c, color_hex: value, hexTouched: true };
        }
        return { ...c, [field]: value };
      })
    );
  };

  const handleSetPrincipalColor = (uid) => {
    setColores((prev) =>
      prev.map((c) => ({ ...c, es_principal: c.uid === uid }))
    );
  };

  const handleToggleColorActiva = (uid) => {
    setColores((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, activa: !c.activa } : c))
    );
  };

  const handleRemoveNewColor = (uid) => {
    setColores((prev) => {
      const filtered = prev.filter((c) => c.uid !== uid);
      if (filtered.length > 0 && !filtered.some((c) => c.es_principal)) {
        filtered[0] = { ...filtered[0], es_principal: true };
      }
      return filtered;
    });
  };

  // --- Handlers Talles ---
  const addSizesList = (rawList) => {
    const incoming = rawList
      .map((s) => String(s || '').trim())
      .filter(Boolean);
    if (incoming.length === 0) return;

    setTalles((prev) => {
      const next = [...prev];
      const indexByLower = new Map(
        next.map((item, idx) => [item.talle.toLowerCase(), idx])
      );

      for (const sz of incoming) {
        const key = sz.toLowerCase();
        if (indexByLower.has(key)) {
          // Si ya existía y estaba oculto, reactivarlo
          const existingIdx = indexByLower.get(key);
          if (!next[existingIdx].activa) {
            next[existingIdx] = { ...next[existingIdx], activa: true };
          }
        } else {
          indexByLower.set(key, next.length);
          next.push({
            talle: sz,
            original_talle: null,
            activa: true,
            totalStock: 0,
            isExisting: false,
          });
        }
      }
      return next;
    });
  };

  const handleAddSizesFromInput = () => {
    if (!talleDraft.trim()) return;
    const parts = talleDraft.split(/[,;\n]+/);
    addSizesList(parts);
    setTalleDraft('');
  };

  const handleToggleSizeActiva = (talleLower) => {
    setTalles((prev) =>
      prev.map((t) =>
        t.talle.toLowerCase() === talleLower ? { ...t, activa: !t.activa } : t
      )
    );
  };

  const handleRemoveNewSize = (talleLower) => {
    setTalles((prev) =>
      prev.filter((t) => t.talle.toLowerCase() !== talleLower)
    );
  };

  // --- Submit ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanNombre = nombre.trim();
    if (!cleanNombre) {
      setError('El nombre de la prenda es obligatorio.');
      return;
    }

    if (!categoriaId) {
      setError('Seleccioná una categoría para la prenda.');
      return;
    }

    const minoristaNum = Number(precioMinorista);
    if (!Number.isFinite(minoristaNum) || minoristaNum < 0 || precioMinorista === '') {
      setError('Ingresá un precio minorista válido.');
      return;
    }

    const costoNum = Math.max(0, Number(precioCosto) || 0);
    const hasWholesale =
      precioMayorista !== '' &&
      precioMayorista !== null &&
      Number(precioMayorista) > 0;
    const mayoristaNum = hasWholesale ? Number(precioMayorista) : null;

    if (mayoristaNum !== null && mayoristaNum > minoristaNum) {
      setError('El precio mayorista no puede ser mayor al precio minorista.');
      return;
    }

    const validColors = colores
      .map((c) => ({
        color: c.color.trim(),
        original_color: c.original_color,
        color_hex: c.color_hex,
        imagen_url: c.imagen_url.trim(),
        es_principal: c.es_principal,
        activa: c.activa,
      }))
      .filter((c) => Boolean(c.color));

    if (validColors.length === 0) {
      setError('Agregá al menos un color para la prenda.');
      return;
    }

    // Verificar que no haya dos colores repetidos en el formulario
    const seenColors = new Set();
    for (const c of validColors) {
      const k = c.color.toLowerCase();
      if (seenColors.has(k)) {
        setError(`El color "${c.color}" está repetido en el formulario.`);
        return;
      }
      seenColors.add(k);
    }

    // Incluir cualquier texto pendiente en los inputs de tag o talle antes de guardar
    let finalTags = [...destacados];
    if (tagDraft.trim()) {
      const extraTags = tagDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const lowerSet = new Set(finalTags.map((x) => x.toLowerCase()));
      for (const et of extraTags) {
        if (!lowerSet.has(et.toLowerCase())) {
          lowerSet.add(et.toLowerCase());
          finalTags.push(et);
        }
      }
    }

    let finalTalles = [...talles];
    if (talleDraft.trim()) {
      const extraSizes = talleDraft
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const lowerSet = new Set(finalTalles.map((t) => t.talle.toLowerCase()));
      for (const es of extraSizes) {
        if (!lowerSet.has(es.toLowerCase())) {
          lowerSet.add(es.toLowerCase());
          finalTalles.push({
            talle: es,
            original_talle: null,
            activa: true,
          });
        }
      }
    }

    if (finalTalles.length === 0) {
      setError('Agregá al menos un talle (ej. S, M, L, 42 o Talle único).');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave({
        nombre: cleanNombre,
        codigo: codigo.trim() || null,
        categoria_id: Number(categoriaId),
        descripcion: descripcion.trim() || null,
        destacados: finalTags,
        precio_costo: costoNum,
        precio_minorista: minoristaNum,
        precio_mayorista: mayoristaNum,
        min_mayorista:
          mayoristaNum !== null ? Math.max(0, Math.trunc(Number(minMayorista) || 0)) : 0,
        nota_precio: notaPrecio.trim() || null,
        tabla_medidas_url: tablaMedidasUrl.trim() || null,
        activo,
        colores: validColors,
        talles: finalTalles.map((t) => ({
          talle: t.talle,
          original_talle: t.original_talle || null,
          activa: t.activa !== false,
        })),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'No se pudo guardar la prenda.');
    } finally {
      setSaving(false);
    }
  };

  const hasWholesaleActive =
    precioMayorista !== '' && Number(precioMayorista) > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? `Editar ${product.nombre}` : 'Nueva prenda'}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#111827]">
              {isEditing ? 'Editar Prenda' : 'Nueva Prenda'}
            </h3>
            {isEditing && (
              <p className="truncate text-xs text-slate-500">
                {product.nombre}
                {product.codigo ? ` · ${product.codigo}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo scrollable mobile-first */}
        <form
          id="product-catalog-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {/* 1. Estado Visible / Oculto */}
          <div className="rounded-lg border border-slate-200 bg-[#F5F5F5] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111827]">
                  {activo ? 'Prenda visible en la tienda' : 'Prenda oculta en la tienda'}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                  {activo
                    ? 'Se muestra en el catálogo público si su categoría también está visible.'
                    : 'Oculta al público. Permanece en Admin conservando su stock e historial.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activo}
                onClick={() => setActivo((prev) => !prev)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  activo
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                {activo ? (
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
            </div>
          </div>

          {/* 2. Información general */}
          <section className="space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Datos de la prenda
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nombre *
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Pantalón Cargo Gabardina"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Código interno (opcional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Ej. SC-PAN-01"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base uppercase text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Categoría *
                </label>
                {onOpenNewCategory && (
                  <button
                    type="button"
                    onClick={onOpenNewCategory}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1E293B] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nueva categoría
                  </button>
                )}
              </div>
              <select
                value={categoriaId}
                onChange={(e) => setCategoriaId(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                    {c.activa === false ? ' (Oculta)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Descripción
              </label>
              <textarea
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Tela, confección, calce y recomendaciones de uso..."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
              />
            </div>

            {/* Tags / Destacados */}
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tags / Características destacadas
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTagsFromInput();
                    }
                  }}
                  placeholder="Ej. 100% Algodón, Costuras reforzadas"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddTagsFromInput}
                  className="shrink-0 rounded-md border border-slate-300 bg-[#F5F5F5] px-3 py-2 text-xs font-bold text-[#111827] hover:bg-slate-200"
                >
                  Agregar
                </button>
              </div>

              {destacados.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {destacados.map((tag, idx) => (
                    <span
                      key={`${tag}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F5F5F5] px-2.5 py-1 text-xs font-medium text-[#1E293B]"
                    >
                      <Tag className="h-3 w-3 shrink-0" />
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(idx)}
                        aria-label={`Quitar tag ${tag}`}
                        className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-[#111827]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. Precios */}
          <section className="space-y-3.5 border-t border-slate-200 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Precios en ARS
            </h4>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Costo interno ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={precioCosto}
                  onChange={(e) => setPrecioCosto(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Minorista ($) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={precioMinorista}
                  onChange={(e) => setPrecioMinorista(e.target.value)}
                  placeholder="25000"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base font-bold text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mayorista ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={precioMayorista}
                  onChange={(e) => setPrecioMayorista(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mín. mayorista (u.)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={!hasWholesaleActive}
                  value={hasWholesaleActive ? minMayorista : '0'}
                  onChange={(e) => setMinMayorista(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Aclaración / Precio personalizado (opcional)
              </label>
              <input
                type="text"
                maxLength={150}
                value={notaPrecio}
                onChange={(e) => setNotaPrecio(e.target.value)}
                placeholder="Ej. Precio por caja de 100 unidades / Consultar por curva"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
              />
            </div>
          </section>

          {/* 4. Colores y Fotos (URL de texto temporal) */}
          <section className="space-y-3.5 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Colores y Fotos (URL)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Ingresá la URL de cada foto (ej. <code className="rounded bg-slate-100 px-1">/productos/...</code> o link externo).
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddColor}
                className="inline-flex items-center gap-1 rounded-md bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#111827]"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar color
              </button>
            </div>

            <div className="space-y-2.5">
              {colores.map((c) => (
                <div
                  key={c.uid}
                  className={`rounded-lg border p-3 transition ${
                    c.activa
                      ? 'border-slate-200 bg-[#F5F5F5]/60'
                      : 'border-slate-200 bg-slate-100/80 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        type="color"
                        value={c.color_hex}
                        onChange={(e) =>
                          handleColorFieldChange(c.uid, 'color_hex', e.target.value)
                        }
                        title="Elegir muestra de color"
                        className="h-9 w-9 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                      />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={c.color}
                        onChange={(e) =>
                          handleColorFieldChange(c.uid, 'color', e.target.value)
                        }
                        placeholder="Nombre del color (ej. Azul marino)"
                        className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base font-medium text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-xs"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSetPrincipalColor(c.uid)}
                        title="Marcar como foto de portada"
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                          c.es_principal
                            ? 'border-amber-400 bg-amber-50 text-amber-800'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${
                            c.es_principal ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                        {c.es_principal ? 'Portada' : 'Hacer portada'}
                      </button>

                      {c.isExisting ? (
                        <button
                          type="button"
                          onClick={() => handleToggleColorActiva(c.uid)}
                          title={
                            c.activa
                              ? 'Ocultar este color en la tienda pública'
                              : 'Volver a mostrar este color en la tienda'
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                            c.activa
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-300 bg-slate-200 text-slate-700'
                          }`}
                        >
                          {c.activa ? (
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
                      ) : (
                        colores.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveNewColor(c.uid)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Quitar
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Input URL de imagen por color */}
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <ImageIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={c.imagen_url}
                        onChange={(e) =>
                          handleColorFieldChange(c.uid, 'imagen_url', e.target.value)
                        }
                        placeholder="URL de foto (ej. /productos/remera-negro.jpg o https://...)"
                        className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-xs"
                      />
                    </div>
                    {c.imagen_url.trim() && (
                      <img
                        src={c.imagen_url.trim()}
                        alt={c.color || 'Vista previa'}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        onLoad={(e) => {
                          e.currentTarget.style.display = 'block';
                        }}
                        className="h-9 w-9 shrink-0 rounded border border-slate-200 bg-white object-cover"
                      />
                    )}
                  </div>

                  {c.isExisting && c.totalStock > 0 && (
                    <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                      Stock actual en este color:{' '}
                      <strong className="text-[#111827]">{c.totalStock} u.</strong>
                      {!c.activa && ' (oculto en tienda, stock conservado)'}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Tabla de medidas URL */}
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                URL de imagen de Tabla de Medidas (opcional)
              </label>
              <input
                type="text"
                value={tablaMedidasUrl}
                onChange={(e) => setTablaMedidasUrl(e.target.value)}
                placeholder="Ej. /productos/tabla-remera.jpeg o https://..."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
              />
            </div>
          </section>

          {/* 5. Talles y sincronización automática con Stock */}
          <section className="space-y-3.5 border-t border-slate-200 pt-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Talles y Sincronización con Stock *
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Podés agregar talles uno por uno, separados por coma o usando los atajos rápidos.
              </p>
            </div>

            {/* Atajos rápidos de curvas habituales */}
            <div className="flex flex-wrap gap-1.5">
              {SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => addSizesList(preset.sizes)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  + {preset.label}
                </button>
              ))}
            </div>

            {/* Input libre de talles */}
            <div className="flex gap-2">
              <input
                type="text"
                value={talleDraft}
                onChange={(e) => setTalleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSizesFromInput();
                  }
                }}
                placeholder="Ej. XL o 38, 40, 42"
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={handleAddSizesFromInput}
                className="shrink-0 rounded-md border border-slate-300 bg-[#F5F5F5] px-3 py-2 text-xs font-bold text-[#111827] hover:bg-slate-200"
              >
                Agregar
              </button>
            </div>

            {/* Chips de talles */}
            {talles.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {talles.map((t) => {
                    const key = t.talle.toLowerCase();
                    if (t.isExisting) {
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleToggleSizeActiva(key)}
                          title={
                            t.activa
                              ? 'Talle visible (tocá para ocultar sin borrar stock)'
                              : 'Talle oculto en tienda (tocá para volver a mostrar)'
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition ${
                            t.activa
                              ? 'border-[#1E293B] bg-[#1E293B] text-white'
                              : 'border-slate-300 bg-slate-100 text-slate-500 line-through'
                          }`}
                        >
                          <span>{t.talle}</span>
                          {t.activa ? (
                            <Eye className="h-3 w-3 opacity-80" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                        </button>
                      );
                    }

                    return (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-600 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900"
                      >
                        <span>{t.talle}</span>
                        <span className="text-[10px] font-semibold text-emerald-700">
                          nuevo
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveNewSize(key)}
                          aria-label={`Quitar talle ${t.talle}`}
                          className="ml-0.5 rounded p-0.5 text-emerald-700 hover:bg-emerald-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
                {isEditing && talles.some((t) => t.isExisting) && (
                  <p className="text-[11px] text-slate-500">
                    Tocá un talle existente para ocultarlo o mostrarlo en la tienda sin perder su stock.
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                Todavía no agregaste talles. Elegí un atajo arriba o escribí los talles de la prenda.
              </p>
            )}

            {/* Resumen de sincronización de matriz de stock */}
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-[#F5F5F5] p-3 text-xs text-slate-700">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E293B]" />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#111827]">
                  {matrixSummary.activeColorsCount}{' '}
                  {matrixSummary.activeColorsCount === 1 ? 'color visible' : 'colores visibles'} ×{' '}
                  {matrixSummary.activeSizesCount}{' '}
                  {matrixSummary.activeSizesCount === 1 ? 'talle visible' : 'talles visibles'} ={' '}
                  {matrixSummary.activeCombinations} variantes activas
                </p>
                {matrixSummary.newCombinations > 0 ? (
                  <p className="text-[11px] text-emerald-800">
                    Se crearán automáticamente{' '}
                    <strong>{matrixSummary.newCombinations}</strong>{' '}
                    {matrixSummary.newCombinations === 1
                      ? 'combinación nueva'
                      : 'combinaciones nuevas'}{' '}
                    en Stock con cantidad inicial <strong>0</strong> (sin modificar el stock ya cargado).
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Todo el stock ya cargado en variantes existentes se mantiene intacto.
                  </p>
                )}
              </div>
            </div>
          </section>
        </form>

        {/* Pie fijo con acciones claras */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex-1 rounded-md border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="product-catalog-form"
            disabled={saving}
            className="flex-1 rounded-md bg-[#1E293B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#111827] disabled:opacity-60 sm:flex-none"
          >
            {saving
              ? 'Guardando...'
              : isEditing
              ? 'Guardar cambios'
              : 'Crear Prenda'}
          </button>
        </div>
      </div>
    </div>
  );
}
