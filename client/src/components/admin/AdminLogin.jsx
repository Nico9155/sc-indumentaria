import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowLeft, LogIn } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export default function AdminLogin() {
  const { loginAdmin } = useStore();
  const [email, setEmail] = useState('admin@scindumentaria.com');
  const [password, setPassword] = useState('demo1234');

  const handleSubmit = (e) => {
    e.preventDefault();
    loginAdmin(email);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F5F5] px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#1E293B] text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold tracking-[0.12em] text-[#111827]">
            SC INDUMENTARIA
          </h1>
          <p className="mt-1 text-xs font-medium uppercase tracking-wider text-slate-500">
            Panel de Administración · Modo Demo
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1E293B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E293B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#111827]"
          >
            <LogIn className="h-4 w-4" />
            Ingresar en Modo Demo
          </button>
        </form>

        <div className="mt-5 rounded-md bg-[#F5F5F5] p-3 text-center text-[11px] text-slate-600">
          Credenciales de prueba precargadas. La sesión y los cambios se guardan
          localmente en tu navegador (<code className="font-mono">localStorage</code>).
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#111827]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al catálogo público
          </Link>
        </div>
      </div>
    </div>
  );
}
