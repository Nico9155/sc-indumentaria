import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ShoppingCart,
  Wallet,
  ClipboardList,
  LogOut,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import AdminLogin from '../components/admin/AdminLogin';
import ProductsStockTab from '../components/admin/ProductsStockTab';
import RegisterSaleTab from '../components/admin/RegisterSaleTab';
import CashHistoryTab from '../components/admin/CashHistoryTab';
import SupplierOrdersTab from '../components/admin/SupplierOrdersTab';

const TABS = [
  { id: 'productos', label: 'Productos y Stock', icon: Package },
  { id: 'pedidos', label: 'Pedidos al Proveedor', icon: ClipboardList },
  { id: 'ventas', label: 'Registrar Venta', icon: ShoppingCart },
  { id: 'caja', label: 'Caja e Historial', icon: Wallet },
];

export default function AdminPage() {
  const { adminUser, logoutAdmin, resetDemoData } = useStore();
  const [activeTab, setActiveTab] = useState('productos');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!adminUser) {
    return <AdminLogin />;
  }

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    resetDemoData();
    setConfirmReset(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] text-[#111827]">
      {/* Header Admin */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#1E293B] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div>
              <span className="block text-sm font-extrabold tracking-[0.14em] sm:text-base">
                SC INDUMENTARIA
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-300">
                Panel de Gestión · {adminUser.email}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Ver Tienda
            </Link>
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-[#111827]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* Pestañas de navegación */}
        <div className="border-t border-slate-700 bg-white">
          <div className="mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
            {TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wider transition sm:text-[13px] ${
                    isActive
                      ? 'border-[#1E293B] text-[#111827]'
                      : 'border-transparent text-slate-500 hover:text-[#111827]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Contenido de pestaña */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'productos' && <ProductsStockTab />}
        {activeTab === 'pedidos' && <SupplierOrdersTab />}
        {activeTab === 'ventas' && (
          <RegisterSaleTab onSaleCompleted={() => setActiveTab('caja')} />
        )}
        {activeTab === 'caja' && <CashHistoryTab />}
      </main>

      {/* Footer Admin con botón discreto Resetear datos */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>SC Indumentaria · Persistencia local en navegador</span>
          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition ${
              confirmReset
                ? 'bg-red-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-[#111827]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {confirmReset
              ? 'Confirmar reseteo de datos'
              : 'Resetear datos de prueba'}
          </button>
        </div>
      </footer>
    </div>
  );
}
