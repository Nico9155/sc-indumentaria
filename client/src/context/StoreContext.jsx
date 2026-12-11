import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { apiRequest, clearLegacyDemoStorage } from '../services/api';
import { fetchPublicCatalogFromSupabase } from '../services/catalogService';

const DEFAULT_MEDIOS_PAGO = [
  { id: 1, nombre: 'Efectivo', activo: true },
  { id: 2, nombre: 'Mercado Pago', activo: true },
  { id: 3, nombre: 'Transferencia', activo: true },
  { id: 4, nombre: 'Tarjeta de Débito', activo: true },
  { id: 5, nombre: 'Tarjeta de Crédito', activo: true },
];

function formatSupabaseAuthError(error) {
  const msg = String(error?.message || '');
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Debés confirmar tu correo electrónico antes de ingresar.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Demasiados intentos. Esperá unos segundos e intentá nuevamente.';
  }
  return msg || 'No se pudo iniciar sesión. Verificá tus datos.';
}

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

  const authActionInProgressRef = useRef(false);
  const verifiedAuthUserIdRef = useRef(null);
  const hasAdminCatalogRef = useRef(false);
  const adminSessionCheckedRef = useRef(false);
  const adminSessionPromiseRef = useRef(null);

  const resetAdminCollections = useCallback(() => {
    hasAdminCatalogRef.current = false;
    setAdminUser(null);
    setVentas([]);
    setMovimientosStock([]);
    setTandas([]);
  }, []);

  // Cargar catálogo público directo desde Supabase (sin pasar por Express ni exponer costos)
  const fetchPublicCatalog = useCallback(async () => {
    try {
      setCatalogError(null);
      const data = await fetchPublicCatalogFromSupabase();
      if (!hasAdminCatalogRef.current) {
        setCategorias(data.categorias || []);
        setProductos(data.productos || []);
      }
    } catch (err) {
      if (!hasAdminCatalogRef.current) {
        setCatalogError(err.message || 'No se pudo cargar el catálogo.');
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  // Cargar todos los datos privados del panel de administración desde Express (requiere Bearer JWT)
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

      hasAdminCatalogRef.current = true;
      setCategorias(adminCatProd.categorias || []);
      setProductos(adminCatProd.productos || []);
      if (Array.isArray(mpRes.medios_pago) && mpRes.medios_pago.length > 0) {
        setMediosPago(mpRes.medios_pago);
      }
      setVentas(salesRes.ventas || []);
      setMovimientosStock(movRes.movimientos || []);
      setTandas(tandasRes.tandas || []);
      setCatalogError(null);
      setCatalogLoading(false);
    } finally {
      setAdminDataLoading(false);
    }
  }, []);

  // Validar sesión admin contra GET /api/me bajo demanda (solo al entrar a /admin)
  const ensureAdminSession = useCallback(async () => {
    if (adminSessionCheckedRef.current) return;
    if (adminSessionPromiseRef.current) return adminSessionPromiseRef.current;

    const task = (async () => {
      authActionInProgressRef.current = true;
      setAuthLoading(true);
      try {
        if (isSupabaseConfigured) {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (session?.access_token) {
            try {
              const meRes = await apiRequest('/api/me', {
                auth: true,
                skipAuthExpiredEvent: true,
              });

              if (meRes?.user) {
                verifiedAuthUserIdRef.current = session.user?.id || null;
                setAdminUser(meRes.user);
                try {
                  await refreshAdminData();
                } catch {
                  // Mantener al admin autenticado aunque falle una carga puntual
                }
                return;
              }
            } catch (err) {
              verifiedAuthUserIdRef.current = null;
              if (err?.status === 401 || err?.status === 403) {
                await supabase.auth.signOut().catch(() => {});
              }
            }
          }
        }
      } finally {
        adminSessionCheckedRef.current = true;
        authActionInProgressRef.current = false;
        adminSessionPromiseRef.current = null;
        setAuthLoading(false);
      }
    })();

    adminSessionPromiseRef.current = task;
    return task;
  }, [refreshAdminData]);

  // Arranque inicial: cargar catálogo público al instante desde Supabase sin esperar a /api/me
  useEffect(() => {
    clearLegacyDemoStorage();

    let mounted = true;
    fetchPublicCatalog();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || authActionInProgressRef.current) {
        return;
      }

      // Diferir tareas asíncronas fuera del callback sincrónico de Supabase Auth
      setTimeout(async () => {
        if (!mounted || authActionInProgressRef.current) return;

        if (event === 'SIGNED_OUT' || !session?.access_token) {
          if (verifiedAuthUserIdRef.current !== null) {
            verifiedAuthUserIdRef.current = null;
            resetAdminCollections();
            await fetchPublicCatalog();
          }
          return;
        }

        if (
          event === 'SIGNED_IN' &&
          adminSessionCheckedRef.current &&
          session.user?.id &&
          session.user.id !== verifiedAuthUserIdRef.current
        ) {
          try {
            const meRes = await apiRequest('/api/me', {
              auth: true,
              skipAuthExpiredEvent: true,
            });
            if (mounted && meRes?.user) {
              verifiedAuthUserIdRef.current = session.user.id;
              setAdminUser(meRes.user);
              await refreshAdminData();
            }
          } catch (err) {
            verifiedAuthUserIdRef.current = null;
            if (err?.status === 401 || err?.status === 403) {
              await supabase.auth.signOut().catch(() => {});
            }
            if (mounted) {
              resetAdminCollections();
              await fetchPublicCatalog();
            }
          }
        }
      }, 0);
    });

    const handleSessionExpired = () => {
      verifiedAuthUserIdRef.current = null;
      resetAdminCollections();
      supabase.auth.signOut().catch(() => {});
      fetchPublicCatalog();
    };

    window.addEventListener('sc:auth-expired', handleSessionExpired);
    return () => {
      mounted = false;
      subscription?.unsubscribe();
      window.removeEventListener('sc:auth-expired', handleSessionExpired);
    };
  }, [fetchPublicCatalog, refreshAdminData, resetAdminCollections]);

  // --- Autenticación con Supabase Auth + validación de rol en Express (/api/me) ---
  const loginAdmin = useCallback(
    async (email, password) => {
      if (!isSupabaseConfigured) {
        throw new Error(
          'Faltan configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el cliente.'
        );
      }

      authActionInProgressRef.current = true;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: String(email || '').trim(),
          password,
        });

        if (error || !data?.session?.access_token) {
          throw new Error(formatSupabaseAuthError(error));
        }

        let meRes;
        try {
          meRes = await apiRequest('/api/me', {
            auth: true,
            skipAuthExpiredEvent: true,
          });
        } catch (err) {
          verifiedAuthUserIdRef.current = null;
          await supabase.auth.signOut().catch(() => {});
          resetAdminCollections();
          throw err;
        }

        if (!meRes?.user) {
          verifiedAuthUserIdRef.current = null;
          await supabase.auth.signOut().catch(() => {});
          resetAdminCollections();
          throw new Error('No se pudo validar el perfil de administrador.');
        }

        verifiedAuthUserIdRef.current = data.session.user?.id || null;
        adminSessionCheckedRef.current = true;
        setAuthLoading(false);
        setAdminUser(meRes.user);
        await refreshAdminData();
        return meRes.user;
      } finally {
        authActionInProgressRef.current = false;
      }
    },
    [refreshAdminData, resetAdminCollections]
  );

  const logoutAdmin = useCallback(async () => {
    authActionInProgressRef.current = true;
    try {
      await supabase.auth.signOut();
    } catch {
      // Limpiar estado local incluso si falla la red
    } finally {
      verifiedAuthUserIdRef.current = null;
      resetAdminCollections();
      authActionInProgressRef.current = false;
      await fetchPublicCatalog();
    }
  }, [fetchPublicCatalog, resetAdminCollections]);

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

  const updateProduct = useCallback(async (productoId, productData) => {
    const res = await apiRequest(`/api/productos/${productoId}`, {
      method: 'PUT',
      auth: true,
      body: productData,
    });

    if (res.producto) {
      setProductos((prev) =>
        prev.map((prod) => (prod.id === productoId ? res.producto : prod))
      );
    }
    return res.producto;
  }, []);

  // --- Categorías ---
  const createCategory = useCallback(async (categoryData) => {
    const res = await apiRequest('/api/categorias', {
      method: 'POST',
      auth: true,
      body: categoryData,
    });
    if (res.categoria) {
      setCategorias((prev) => [...prev, res.categoria]);
    }
    return res.categoria;
  }, []);

  const updateCategory = useCallback(async (categoriaId, categoryData) => {
    const res = await apiRequest(`/api/categorias/${categoriaId}`, {
      method: 'PUT',
      auth: true,
      body: categoryData,
    });
    if (res.categoria) {
      setCategorias((prev) =>
        prev.map((cat) => (cat.id === categoriaId ? res.categoria : cat))
      );
    }
    return res.categoria;
  }, []);

  const toggleCategoryActive = useCallback(async (categoriaId) => {
    const res = await apiRequest(`/api/categorias/${categoriaId}/activa`, {
      method: 'PATCH',
      auth: true,
    });
    const updatedActiva = res.categoria?.activa;
    setCategorias((prev) =>
      prev.map((cat) =>
        cat.id === categoriaId
          ? {
              ...cat,
              activa:
                typeof updatedActiva === 'boolean' ? updatedActiva : !cat.activa,
            }
          : cat
      )
    );
    return res.categoria;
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
        ensureAdminSession,
        refreshAdminData,
        fetchPublicCatalog,
        applyStockChanges,
        toggleProductActive,
        createProduct,
        updateProduct,
        createCategory,
        updateCategory,
        toggleCategoryActive,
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
