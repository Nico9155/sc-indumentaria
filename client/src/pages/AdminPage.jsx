import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ShoppingCart,
  Wallet,
  ClipboardList,
  LogOut,
  ExternalLink,
  RefreshCw,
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
  const {
    adminUser,
    authLoading,
    adminDataLoading,
    ensureAdminSession,
    logoutAdmin,
    refreshAdminData,
  } = useStore();
  const [activeTab, setActiveTab] = useState('productos');

  useEffect(() => {
    ensureAdminSession();
  }, [ensureAdminSession]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] px-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-xs font-semibold text-slate-700 shadow-xs">
          <RefreshCw className="h-4 w-4 animate-spin text-[#1E293B]" />
          Verificando sesión...
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLogin />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] text-[#111827]">
      {/* Header Admin */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#081221] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpeg"
              alt="SC Indumentaria"
              className="h-10 w-40 object-cover object-center sm:h-11 sm:w-44"
            />
            <span className="hidden border-l border-slate-700 pl-3 text-[11px] font-medium uppercase tracking-wider text-slate-300 md:inline">
              Gestión · {adminUser.nombre}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAdminData}
              disabled={adminDataLoading}
              title="Sincronizar datos con el servidor"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${adminDataLoading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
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

      {/* Footer Admin */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>SC Indumentaria · Sincronizado con PostgreSQL (Supabase)</span>
          <span className="text-[11px] text-slate-400">
            Sesión activa: {adminUser.nombre}
          </span>
        </div>
      </footer>
    </div>
  );
}
