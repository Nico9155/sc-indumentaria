import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middlewares/error.middleware.js';

export const ACCESS_TOKEN_EXPIRES_IN = '1h';
export const REFRESH_TOKEN_DAYS = 7;
export const REFRESH_COOKIE_NAME = 'sc_refresh_token';

function ensureSecrets() {
  if (!env.JWT_SECRET || !env.JWT_REFRESH_SECRET) {
    throw new AppError(
      'Faltan configurar JWT_SECRET o JWT_REFRESH_SECRET en las variables de entorno del servidor.',
      500
    );
  }
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user) {
  ensureSecrets();
  return jwt.sign(
    {
      sub: Number(user.id),
      email: user.email,
      nombre: user.nombre,
      rol: user.rol,
    },
    env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
  );
}

export function signRefreshToken(user) {
  ensureSecrets();
  return jwt.sign(
    {
      sub: Number(user.id),
      jti: crypto.randomUUID(),
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: `${REFRESH_TOKEN_DAYS}d` }
  );
}

export function verifyAccessToken(token) {
  ensureSecrets();
  return jwt.verify(token, env.JWT_SECRET);
}

export function verifyRefreshToken(token) {
  ensureSecrets();
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

export function getRefreshCookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  };
}
