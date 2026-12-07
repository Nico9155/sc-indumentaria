const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');

const TOKEN_KEYS = {
  access: 'sc_auth_access_token',
  refresh: 'sc_auth_refresh_token',
};

// Claves viejas del prototipo local que limpiamos automáticamente
const LEGACY_DEMO_KEYS = [
  'sc_indumentaria_productos_v3',
  'sc_indumentaria_ventas_v2',
  'sc_indumentaria_movimientos_stock_v2',
  'sc_indumentaria_admin_auth_v1',
  'sc_indumentaria_tandas_v1',
];

export function clearLegacyDemoStorage() {
  try {
    LEGACY_DEMO_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignorar si el navegador restringe almacenamiento
  }
}

export function getStoredTokens() {
  try {
    return {
      accessToken: localStorage.getItem(TOKEN_KEYS.access),
      refreshToken: localStorage.getItem(TOKEN_KEYS.refresh),
    };
  } catch {
    return { accessToken: null, refreshToken: null };
  }
}

export function setStoredTokens({ accessToken, refreshToken }) {
  try {
    if (accessToken) {
      localStorage.setItem(TOKEN_KEYS.access, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(TOKEN_KEYS.refresh, refreshToken);
    }
  } catch {
    // Ignorar errores de cuota
  }
}

export function clearStoredTokens() {
  try {
    localStorage.removeItem(TOKEN_KEYS.access);
    localStorage.removeItem(TOKEN_KEYS.refresh);
  } catch {
    // Ignorar
  }
}

let refreshPromise = null;

async function attemptTokenRefresh() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { refreshToken } = getStoredTokens();
    const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    });

    if (!res.ok) {
      clearStoredTokens();
      throw new Error('Sesión expirada');
    }

    const data = await res.json();
    setStoredTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return data;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

/**
 * Cliente HTTP centralizado con soporte de Bearer JWT y rotación transparente de sesión (7 días).
 */
export async function apiRequest(path, { method = 'GET', body, auth = false, _retried = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Si venció el Access Token (1h) pero existe Refresh Token (7d), renovar en segundo plano y reintentar
  if (response.status === 401 && auth && !_retried) {
    try {
      await attemptTokenRefresh();
      return await apiRequest(path, { method, body, auth, _retried: true });
    } catch {
      clearStoredTokens();
      window.dispatchEvent(new CustomEvent('sc:auth-expired'));
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || 'Error al comunicarse con el servidor.');
    error.status = response.status;
    throw error;
  }

  return data;
}
