import { AppError } from './error.middleware.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Protege rutas privadas del panel de administración verificando el JWT Bearer.
 */
export function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('No autorizado. Se requiere iniciar sesión.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Token de autenticación vacío.', 401);
  }

  const payload = verifyAccessToken(token);

  req.user = {
    id: Number(payload.sub),
    email: payload.email,
    nombre: payload.nombre,
    rol: payload.rol,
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
