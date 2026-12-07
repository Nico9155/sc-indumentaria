import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  apiRequest,
  clearLegacyDemoStorage,
  getStoredTokens,
  setStoredTokens,
  clearStoredTokens,
} from '../services/api';

const DEFAULT_MEDIOS_PAGO = [
  { id: 1, nombre: 'Efectivo', activo: true },
  { id: 2, nombre: 'Mercado Pago', activo: true },
  { id: 3, nombre: 'Transferencia', activo: true },
  { id: 4, nombre: 'Tarjeta de Débito', activo: true },
  { id: 5, nombre: 'Tarjeta de Crédito', activo: true },
];

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [mediosPago, setMediosPago] = useState(DEFAULT_MEDIOS_PAGO);
  const [ventas, setVentas] = useState([]);
  const [movimientosStock, setMovimientosStock] = useState([]);
  const [tandas, setTandas] = useState([]);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);

  const [adminUser, setAdminUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminDataLoading, setAdminDataLoading] = useState(false);

  // Cargar catálogo público (sin precios de costo)
  const fetchPublicCatalog = useCallback(async () => {
    try {
      setCatalogError(null);
      const data = await apiRequest('/api/productos');
      setCategorias(data.categorias || []);
      setProductos(data.productos || []);
    } catch (err) {
      setCatalogError(err.message || 'No se pudo cargar el catálogo.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  // Cargar todos los datos privados del panel de administración (requiere JWT)
  const refreshAdminData = useCallback(async () => {
    setAdminDataLoading(true);
    try {
      const [adminCatProd, mpRes, salesRes, movRes, tandasRes] = await Promise.all([
        apiRequest('/api/productos/admin', { auth: true }),
        apiRequest('/api/ventas/medios-pago', { auth: true }),
        apiRequest('/api/ventas', { auth: true }),
        apiRequest('/api/inventario/movimientos', { auth: true }),
        apiRequest('/api/pedidos', { auth: true }),
      ]);

      setCategorias(adminCatProd.categorias || []);
      setProductos(adminCatProd.productos || []);
      if (Array.isArray(mpRes.medios_pago) && mpRes.medios_pago.length > 0) {
        setMediosPago(mpRes.medios_pago);
      }
      setVentas(salesRes.ventas || []);
      setMovimientosStock(movRes.movimientos || []);
      setTandas(tandasRes.tandas || []);
      setCatalogLoading(false);
    } finally {
      setAdminDataLoading(false);
    }
  }, []);

  // Arranque inicial: limpiar localStorage viejo, restaurar sesión si existe o cargar catálogo público
  useEffect(() => {
    clearLegacyDemoStorage();

    let mounted = true;
    (async () => {
      const { accessToken, refreshToken } = getStoredTokens();
      if (accessToken || refreshToken) {
        try {
          const meRes = await apiRequest('/api/auth/me', { auth: true });
          if (mounted && meRes.user) {
            setAdminUser(meRes.user);
            await refreshAdminData();
            if (mounted) setAuthLoading(false);
            return;
          }
        } catch {
          clearStoredTokens();
        }
      }

      if (mounted) {
        setAuthLoading(false);
        await fetchPublicCatalog();
      }
    })();

    const handleSessionExpired = () => {
      setAdminUser(null);
      setVentas([]);
      setMovimientosStock([]);
      setTandas([]);
      fetchPublicCatalog();
    };

    window.addEventListener('sc:auth-expired', handleSessionExpired);
    return () => {
      mounted = false;
      window.removeEventListener('sc:auth-expired', handleSessionExpired);
    };
  }, [fetchPublicCatalog, refreshAdminData]);

  // --- Autenticación ---
  const loginAdmin = useCallback(
    async (email, password) => {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });

      setStoredTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      setAdminUser(data.user);
      await refreshAdminData();
      return data.user;
    },
    [refreshAdminData]
  );

  const logoutAdmin = useCallback(async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        body: refreshToken ? { refreshToken } : {},
      });
    } catch {
      // Limpiar localmente aunque falle la red
    } finally {
      clearStoredTokens();
      setAdminUser(null);
      setVentas([]);
      setMovimientosStock([]);
      setTandas([]);
      await fetchPublicCatalog();
    }
  }, [fetchPublicCatalog]);

  // --- Productos e Inventario ---
  const applyStockChanges = useCallback(
    async (changes, motivo = 'Ajuste manual desde panel de stock') => {
      if (!changes || changes.length === 0) return { ok: true, applied: 0 };

      const res = await apiRequest('/api/inventario/ajustes', {
        method: 'POST',
        auth: true,
        body: { changes, motivo },
      });

      const [adminCatProd, movRes] = await Promise.all([
        apiRequest('/api/productos/admin', { auth: true }),
        apiRequest('/api/inventario/movimientos', { auth: true }),
      ]);
      setProductos(adminCatProd.productos || []);
      setMovimientosStock(movRes.movimientos || []);

      return { ok: true, applied: res.applied || 0 };
    },
    []
  );

  const toggleProductActive = useCallback(async (productoId) => {
    const res = await apiRequest(`/api/productos/${productoId}/activo`, {
      method: 'PATCH',
      auth: true,
    });
    const updatedActivo = res.producto?.activo;
    setProductos((prev) =>
      prev.map((prod) =>
        prod.id === productoId
          ? { ...prod, activo: typeof updatedActivo === 'boolean' ? updatedActivo : !prod.activo }
          : prod
      )
    );
  }, []);

  const createProduct = useCallback(async (newProductData) => {
    const res = await apiRequest('/api/productos', {
      method: 'POST',
      auth: true,
      body: newProductData,
    });

    if (res.producto) {
      setProductos((prev) => [res.producto, ...prev]);
    }
    const movRes = await apiRequest('/api/inventario/movimientos', { auth: true });
    setMovimientosStock(movRes.movimientos || []);
    return res.producto;
  }, []);

  // --- Ventas y Caja ---
  const registerSale = useCallback(async ({ items, medio_pago, cliente_nota }) => {
    if (!items || items.length === 0) {
      return { ok: false, error: 'El ticket está vacío.' };
    }

    try {
      const res = await apiRequest('/api/ventas', {
        method: 'POST',
        auth: true,
        body: {
          items,
          medio_pago,
          cliente_nota,
        },
      });

      const [adminCatProd, salesRes, movRes] = await Promise.all([
        apiRequest('/api/productos/admin', { auth: true }),
        apiRequest('/api/ventas', { auth: true }),
        apiRequest('/api/inventario/movimientos', { auth: true }),
      ]);

      setProductos(adminCatProd.productos || []);
      setVentas(salesRes.ventas || []);
      setMovimientosStock(movRes.movimientos || []);

      return { ok: true, venta: res.venta };
    } catch (err) {
      return {
        ok: false,
        error: err.message || 'No se pudo registrar la venta.',
      };
    }
  }, []);

  const voidSale = useCallback(async (ventaId, motivo = '') => {
    try {
      await apiRequest(`/api/ventas/${ventaId}/anular`, {
        method: 'PATCH',
        auth: true,
        body: { motivo },
      });

      const [adminCatProd, salesRes, movRes] = await Promise.all([
        apiRequest('/api/productos/admin', { auth: true }),
        apiRequest('/api/ventas', { auth: true }),
        apiRequest('/api/inventario/movimientos', { auth: true }),
      ]);

      setProductos(adminCatProd.productos || []);
      setVentas(salesRes.ventas || []);
      setMovimientosStock(movRes.movimientos || []);

      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err.message || 'No se pudo anular la venta.',
      };
    }
  }, []);

  // --- Tandas de Pedido al Proveedor ---
  const replaceTandaInState = useCallback((updatedTanda) => {
    if (!updatedTanda) return;
    setTandas((prev) =>
      prev.map((t) => (t.id === updatedTanda.id ? updatedTanda : t))
    );
  }, []);

  const createTanda = useCallback(async (customName = '') => {
    const res = await apiRequest('/api/pedidos', {
      method: 'POST',
      auth: true,
      body: customName.trim() ? { nombre: customName.trim() } : {},
    });
    if (res.tanda) {
      setTandas((prev) => [res.tanda, ...prev]);
    }
    return res.tanda;
  }, []);

  const updateTandaName = useCallback(
    async (tandaId, newName) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const res = await apiRequest(`/api/pedidos/${tandaId}`, {
        method: 'PATCH',
        auth: true,
        body: { nombre: trimmed },
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const updateTandaStatus = useCallback(
    async (tandaId, newEstado) => {
      const res = await apiRequest(`/api/pedidos/${tandaId}`, {
        method: 'PATCH',
        auth: true,
        body: { estado: newEstado },
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const archiveTanda = useCallback(
    async (tandaId) => {
      const res = await apiRequest(`/api/pedidos/${tandaId}`, {
        method: 'PATCH',
        auth: true,
        body: { archivada: true },
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const deleteTanda = useCallback(async (tandaId) => {
    await apiRequest(`/api/pedidos/${tandaId}`, {
      method: 'DELETE',
      auth: true,
    });
    setTandas((prev) => prev.filter((t) => t.id !== tandaId));
  }, []);

  const saveClientOrderInTanda = useCallback(
    async (tandaId, clienteNombre, items) => {
      const cleanName = clienteNombre.trim();
      if (!cleanName || !items || items.length === 0) return;

      const res = await apiRequest(`/api/pedidos/${tandaId}/clientes`, {
        method: 'POST',
        auth: true,
        body: {
          cliente: cleanName,
          items,
        },
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const toggleClientDelivered = useCallback(
    async (tandaId, clientOrderIdOrName) => {
      const res = await apiRequest(`/api/pedidos/${tandaId}/clientes/entrega`, {
        method: 'PATCH',
        auth: true,
        body: { cliente: clientOrderIdOrName },
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const removeClientItemFromTanda = useCallback(
    async (tandaId, _clientOrderId, itemId) => {
      const res = await apiRequest(`/api/pedidos/${tandaId}/items/${itemId}`, {
        method: 'DELETE',
        auth: true,
      });
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const removeClientOrderFromTanda = useCallback(
    async (tandaId, clientOrderIdOrName) => {
      const res = await apiRequest(
        `/api/pedidos/${tandaId}/clientes?cliente=${encodeURIComponent(
          clientOrderIdOrName
        )}`,
        {
          method: 'DELETE',
          auth: true,
        }
      );
      replaceTandaInState(res.tanda);
    },
    [replaceTandaInState]
  );

  const impactTandaStock = useCallback(
    async (tandaId) => {
      const res = await apiRequest(`/api/pedidos/${tandaId}/impactar-stock`, {
        method: 'POST',
        auth: true,
      });

      replaceTandaInState(res.tanda);

      const [adminCatProd, movRes] = await Promise.all([
        apiRequest('/api/productos/admin', { auth: true }),
        apiRequest('/api/inventario/movimientos', { auth: true }),
      ]);
      setProductos(adminCatProd.productos || []);
      setMovimientosStock(movRes.movimientos || []);

      return res;
    },
    [replaceTandaInState]
  );

  return (
    <StoreContext.Provider
      value={{
        categorias,
        productos,
        mediosPago,
        ventas,
        movimientosStock,
        tandas,
        catalogLoading,
        catalogError,
        adminUser,
        authLoading,
        adminDataLoading,
        loginAdmin,
        logoutAdmin,
        refreshAdminData,
        fetchPublicCatalog,
        applyStockChanges,
        toggleProductActive,
        createProduct,
        registerSale,
        voidSale,
        createTanda,
        updateTandaName,
        updateTandaStatus,
        archiveTanda,
        deleteTanda,
        saveClientOrderInTanda,
        toggleClientDelivered,
        removeClientItemFromTanda,
        removeClientOrderFromTanda,
        impactTandaStock,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}
