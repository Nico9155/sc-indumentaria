import { supabase } from '../lib/supabase';

const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');

// Claves viejas del prototipo local y tokens manuales previos que limpiamos automáticamente
const LEGACY_DEMO_KEYS = [
  'sc_indumentaria_productos_v3',
  'sc_indumentaria_ventas_v2',
  'sc_indumentaria_movimientos_stock_v2',
  'sc_indumentaria_admin_auth_v1',
  'sc_indumentaria_tandas_v1',
  'sc_auth_access_token',
  'sc_auth_refresh_token',
];

export function clearLegacyDemoStorage() {
  try {
    LEGACY_DEMO_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignorar si el navegador restringe almacenamiento
  }
}

/**
 * Cliente HTTP centralizado para las rutas privadas del panel Admin (Express).
 * Antes de cada request privado obtiene el access_token actual desde supabase.auth.getSession()
 * y lo envía en el header Authorization: Bearer <token>.
 */
export async function apiRequest(
  path,
  { method = 'GET', body, auth = false, skipAuthExpiredEvent = false } = {}
) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && auth && !skipAuthExpiredEvent) {
      window.dispatchEvent(new CustomEvent('sc:auth-expired'));
    }
    const error = new Error(data.message || 'Error al comunicarse con el servidor.');
    error.status = response.status;
    throw error;
  }

  return data;
}
