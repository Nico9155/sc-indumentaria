import { supabase } from '../config/supabase.js';
import { pool } from '../config/db.js';
import { AppError } from './error.middleware.js';

/**
 * Protege rutas privadas del panel de administración:
 * 1. Valida el Access Token Bearer contra Supabase Auth.
 * 2. Verifica que el usuario exista y esté activo en la tabla public.usuarios.
 */
export async function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('No autorizado. Se requiere iniciar sesión.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Token de autenticación vacío.', 401);
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.id) {
    throw new AppError('Sesión inválida o expirada. Iniciá sesión nuevamente.', 401);
  }

  const { rows } = await pool.query(
    `SELECT id, nombre, email, rol, activo
     FROM usuarios
     WHERE auth_user_id = $1 AND activo = TRUE
     LIMIT 1`,
    [data.user.id]
  );

  const adminUser = rows[0];
  if (!adminUser) {
    throw new AppError(
      'Acceso denegado. Tu cuenta no posee permisos de administrador activo.',
      403
    );
  }

  req.user = {
    id: Number(adminUser.id),
    nombre: adminUser.nombre,
    email: adminUser.email,
    rol: adminUser.rol,
  };

  next();
}

/**
 * Restringe el acceso a roles específicos (ej. requireRole('SUPERADMIN')).
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.rol)) {
      throw new AppError('No tenés permisos suficientes para esta operación.', 403);
    }
    next();
  };
}
