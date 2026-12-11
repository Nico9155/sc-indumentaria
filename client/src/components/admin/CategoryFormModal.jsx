import { useState, useEffect } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';

export default function CategoryFormModal({
  category = null,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(category?.id);
  const [nombre, setNombre] = useState(category?.nombre || '');
  const [activa, setActiva] = useState(
    typeof category?.activa === 'boolean' ? category.activa : true
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = nombre.trim();
    if (!cleanName) {
      setError('Ingresá un nombre para la categoría.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave({ nombre: cleanName, activa });
      onClose();
    } catch (err) {
      setError(err.message || 'No se pudo guardar la categoría.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Editar categoría' : 'Nueva categoría'}
    >
      <div
        className="flex w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <h3 className="text-base font-bold text-[#111827]">
            {isEditing ? 'Editar Categoría' : 'Nueva Categoría'}
          </h3>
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

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nombre de la categoría *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              autoFocus
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Camperas de Abrigo"
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-base text-[#111827] focus:border-[#1E293B] focus:outline-none sm:text-sm"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F5F5F5] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111827]">
                  {activa ? 'Visible en la tienda' : 'Oculta en la tienda'}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                  {activa
                    ? 'Los clientes pueden ver esta categoría y sus prendas activas.'
                    : 'No se muestra al público, pero se conserva en Admin con su stock e historial.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activa}
                onClick={() => setActiva((prev) => !prev)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  activa
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                {activa ? (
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

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3.5">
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
              disabled={saving}
              className="flex-1 rounded-md bg-[#1E293B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#111827] disabled:opacity-60 sm:flex-none"
            >
              {saving
                ? 'Guardando...'
                : isEditing
                ? 'Guardar cambios'
                : 'Crear categoría'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
