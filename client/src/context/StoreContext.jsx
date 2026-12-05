import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  INITIAL_CATEGORIAS,
  INITIAL_PRODUCTOS,
  INITIAL_VENTAS,
  INITIAL_MOVIMIENTOS_STOCK,
  INITIAL_PEDIDOS_PROVEEDOR,
} from '../data/mockData';

const STORAGE_KEYS = {
  productos: 'sc_indumentaria_productos_v3',
  ventas: 'sc_indumentaria_ventas_v2',
  movimientos: 'sc_indumentaria_movimientos_stock_v2',
  pedidosProveedor: 'sc_indumentaria_pedidos_proveedor_v2',
  auth: 'sc_indumentaria_admin_auth_v1',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [categorias] = useState(INITIAL_CATEGORIAS);
  const [productos, setProductos] = useState(() =>
    readStorage(STORAGE_KEYS.productos, INITIAL_PRODUCTOS)
  );
  const [ventas, setVentas] = useState(() =>
    readStorage(STORAGE_KEYS.ventas, INITIAL_VENTAS)
  );
  const [movimientosStock, setMovimientosStock] = useState(() =>
    readStorage(STORAGE_KEYS.movimientos, INITIAL_MOVIMIENTOS_STOCK)
  );
  const [pedidosProveedor, setPedidosProveedor] = useState(() =>
    readStorage(STORAGE_KEYS.pedidosProveedor, INITIAL_PEDIDOS_PROVEEDOR)
  );
  const [adminUser, setAdminUser] = useState(() =>
    readStorage(STORAGE_KEYS.auth, null)
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.productos, JSON.stringify(productos));
  }, [productos]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ventas, JSON.stringify(ventas));
  }, [ventas]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.movimientos,
      JSON.stringify(movimientosStock)
    );
  }, [movimientosStock]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.pedidosProveedor,
      JSON.stringify(pedidosProveedor)
    );
  }, [pedidosProveedor]);

  useEffect(() => {
    if (adminUser) {
      localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(adminUser));
    } else {
      localStorage.removeItem(STORAGE_KEYS.auth);
    }
  }, [adminUser]);

  const loginAdmin = useCallback((email) => {
    setAdminUser({
      email: email || 'admin@scindumentaria.com',
      nombre: 'Administrador',
      loggedAt: new Date().toISOString(),
    });
  }, []);

  const logoutAdmin = useCallback(() => {
    setAdminUser(null);
  }, []);

  const applyStockChanges = useCallback(
    (changes) => {
      if (!changes || changes.length === 0) return 0;

      const changeMap = new Map();
      changes.forEach((c) => {
        changeMap.set(c.varianteId, Math.max(0, Number(c.newStock) || 0));
      });

      const now = new Date().toISOString();
      const newMovements = [];
      let seq = 0;

      const nextProductos = productos.map((prod) => {
        let modified = false;
        const nextVariantes = prod.variantes.map((v) => {
          if (!changeMap.has(v.id)) return v;
          const nextStock = changeMap.get(v.id);
          if (nextStock === v.stock) return v;
          modified = true;
          newMovements.push({
            id: Date.now() + seq++,
            fecha: now,
            producto_id: prod.id,
            producto_nombre: prod.nombre,
            variante_id: v.id,
            color: v.color,
            talle: v.talle,
            tipo: 'Ajuste manual',
            diferencia: nextStock - v.stock,
            stock_anterior: v.stock,
            stock_nuevo: nextStock,
          });
          return { ...v, stock: nextStock };
        });
        return modified ? { ...prod, variantes: nextVariantes } : prod;
      });

      if (newMovements.length > 0) {
        setProductos(nextProductos);
        setMovimientosStock((prev) => [...newMovements, ...prev]);
      }

      return newMovements.length;
    },
    [productos]
  );

  const toggleProductActive = useCallback((productoId) => {
    setProductos((prev) =>
      prev.map((prod) =>
        prod.id === productoId ? { ...prod, activo: !prod.activo } : prod
      )
    );
  }, []);

  const createProduct = useCallback((newProductData) => {
    setProductos((prev) => {
      const nextProdId = prev.reduce((max, p) => Math.max(max, p.id), 0) + 1;
      const maxVarId = prev.reduce(
        (max, p) =>
          Math.max(
            max,
            p.variantes.reduce((vMax, v) => Math.max(vMax, v.id), 0)
          ),
        nextProdId * 1000
      );

      let varSeq = maxVarId + 1;
      const variantes = newProductData.variantes.map((v) => ({
        id: varSeq++,
        producto_id: nextProdId,
        sku:
          v.sku ||
          `${(newProductData.codigo || `SC-${nextProdId}`).toUpperCase()}-${v.color
            .slice(0, 3)
            .toUpperCase()}-${v.talle}`,
        color: v.color,
        color_hex: v.color_hex || '#1E293B',
        talle: v.talle,
        imagen_url: v.imagen_url || '/productos/pantalon-cargo-azul.jpg',
        stock: Math.max(0, Number(v.stock) || 0),
        costo: Math.max(0, Number(v.costo) || 0),
        precio_normal: Math.max(0, Number(v.precio_normal) || 0),
        precio_mayorista: Math.max(0, Number(v.precio_mayorista) || 0),
      }));

      const created = {
        id: nextProdId,
        codigo: (newProductData.codigo || `SC-PRD-0${nextProdId}`).toUpperCase(),
        nombre: newProductData.nombre.trim(),
        categoria_id: Number(newProductData.categoria_id),
        descripcion: newProductData.descripcion.trim(),
        destacados: [],
        nota_precio: null,
        min_mayorista: Number(newProductData.min_mayorista) || 5,
        activo: true,
        tabla_medidas_url: null,
        created_at: new Date().toISOString(),
        variantes,
      };

      return [created, ...prev];
    });
  }, []);

  const registerSale = useCallback(
    ({ items, medio_pago, cliente_nota }) => {
      if (!items || items.length === 0) {
        return { ok: false, error: 'El ticket está vacío.' };
      }

      const now = new Date().toISOString();

      const qtyByVariant = new Map();
      items.forEach((it) => {
        qtyByVariant.set(
          it.variante_id,
          (qtyByVariant.get(it.variante_id) || 0) + it.cantidad
        );
      });

      const saleMovements = [];
      let seq = 0;

      const nextProductos = productos.map((prod) => {
        let modified = false;
        const nextVariantes = prod.variantes.map((v) => {
          if (!qtyByVariant.has(v.id)) return v;
          const qtySold = qtyByVariant.get(v.id);
          const nextStock = Math.max(0, v.stock - qtySold);
          modified = true;
          saleMovements.push({
            id: Date.now() + seq++,
            fecha: now,
            producto_id: prod.id,
            producto_nombre: prod.nombre,
            variante_id: v.id,
            color: v.color,
            talle: v.talle,
            tipo: 'Venta',
            diferencia: nextStock - v.stock,
            stock_anterior: v.stock,
            stock_nuevo: nextStock,
          });
          return { ...v, stock: nextStock };
        });
        return modified ? { ...prod, variantes: nextVariantes } : prod;
      });

      setProductos(nextProductos);

      if (saleMovements.length > 0) {
        setMovimientosStock((prev) => [...saleMovements, ...prev]);
      }

      setVentas((prev) => {
        const nextVentaId = prev.reduce((max, v) => Math.max(max, v.id), 1000) + 1;
        const detalle_ventas = items.map((it, idx) => ({
          id: Date.now() + idx,
          venta_id: nextVentaId,
          producto_id: it.producto_id,
          producto_nombre: it.producto_nombre,
          variante_id: it.variante_id,
          color: it.color,
          talle: it.talle,
          cantidad: it.cantidad,
          tipo_precio: it.tipo_precio,
          precio_unitario: it.precio_unitario,
          costo_unitario: it.costo_unitario,
          subtotal: it.precio_unitario * it.cantidad,
        }));

        const total = detalle_ventas.reduce((acc, d) => acc + d.subtotal, 0);
        const costo_total = detalle_ventas.reduce(
          (acc, d) => acc + d.costo_unitario * d.cantidad,
          0
        );
        const ganancia_neta = total - costo_total;

        const nuevaVenta = {
          id: nextVentaId,
          fecha: now,
          medio_pago,
          cliente_nota: cliente_nota?.trim() || 'Venta mostrador',
          total,
          costo_total,
          ganancia_neta,
          detalle_ventas,
        };

        return [nuevaVenta, ...prev];
      });

      return { ok: true };
    },
    [productos]
  );

  // Pedidos al Proveedor (persistidos en localStorage, listos para migrar a Supabase)
  const addSupplierOrder = useCallback((orderData) => {
    const qty = Math.max(1, Number(orderData.cantidad) || 1);
    const costoUnit = Math.max(0, Number(orderData.costo_unitario) || 0);
    const newOrder = {
      id: Date.now(),
      fecha: new Date().toISOString(),
      cliente_nombre: orderData.cliente_nombre.trim(),
      producto_id: orderData.producto_id,
      producto_nombre: orderData.producto_nombre,
      variante_id: orderData.variante_id,
      color: orderData.color,
      talle: orderData.talle,
      cantidad: qty,
      costo_unitario: costoUnit,
      subtotal_costo: costoUnit * qty,
      estado: orderData.estado || 'Pendiente',
    };
    setPedidosProveedor((prev) => [newOrder, ...prev]);
    return newOrder;
  }, []);

  const updateSupplierOrderStatus = useCallback((orderId, newStatus) => {
    setPedidosProveedor((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, estado: newStatus } : o))
    );
  }, []);

  const deleteSupplierOrder = useCallback((orderId) => {
    setPedidosProveedor((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const resetDemoData = useCallback(() => {
    setProductos(INITIAL_PRODUCTOS);
    setVentas(INITIAL_VENTAS);
    setMovimientosStock(INITIAL_MOVIMIENTOS_STOCK);
    setPedidosProveedor(INITIAL_PEDIDOS_PROVEEDOR);
    localStorage.setItem(STORAGE_KEYS.productos, JSON.stringify(INITIAL_PRODUCTOS));
    localStorage.setItem(STORAGE_KEYS.ventas, JSON.stringify(INITIAL_VENTAS));
    localStorage.setItem(
      STORAGE_KEYS.movimientos,
      JSON.stringify(INITIAL_MOVIMIENTOS_STOCK)
    );
    localStorage.setItem(
      STORAGE_KEYS.pedidosProveedor,
      JSON.stringify(INITIAL_PEDIDOS_PROVEEDOR)
    );
  }, []);

  return (
    <StoreContext.Provider
      value={{
        categorias,
        productos,
        ventas,
        movimientosStock,
        pedidosProveedor,
        adminUser,
        loginAdmin,
        logoutAdmin,
        applyStockChanges,
        toggleProductActive,
        createProduct,
        registerSale,
        addSupplierOrder,
        updateSupplierOrderStatus,
        deleteSupplierOrder,
        resetDemoData,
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
