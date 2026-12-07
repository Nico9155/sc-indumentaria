import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';
import {
  REFRESH_TOKEN_DAYS,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';

function formatUser(row) {
  return {
    id: Number(row.id),
    nombre: row.nombre,
    email: row.email,
    rol: row.rol,
  };
}

function getRefreshExpiryDate() {
  return new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Valida credenciales (admitiendo nombre de usuario o correo electrónico),
 * verifica que el usuario esté activo y emite Access + Refresh Token.
 */
export async function loginUser({ email, identifier, password }) {
  const rawLogin = identifier ?? email;
  if (!rawLogin || typeof rawLogin !== 'string' || !password || typeof password !== 'string') {
    throw new AppError('Debés ingresar tu usuario (o correo) y contraseña.', 400);
  }

  const normalizedLogin = rawLogin.trim().toLowerCase();

  const { rows } = await pool.query(
    `SELECT id, nombre, email, password_hash, rol, activo
     FROM usuarios
     WHERE LOWER(TRIM(email)) = $1
        OR LOWER(TRIM(nombre)) = $1
     ORDER BY (LOWER(TRIM(email)) = $1) DESC, id ASC
     LIMIT 1`,
    [normalizedLogin]
  );

  const userRow = rows[0];
  if (!userRow) {
    throw new AppError('Credenciales inválidas.', 401);
  }

  const passwordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordValid) {
    throw new AppError('Credenciales inválidas.', 401);
  }

  if (!userRow.activo) {
    throw new AppError('Esta cuenta de usuario se encuentra desactivada.', 403);
  }

  const user = formatUser(userRow);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = getRefreshExpiryDate();

  await pool.query(
    `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at, revoked)
     VALUES ($1, $2, $3, FALSE)`,
    [user.id, tokenHash, expiresAt]
  );

  return {
    user,
    accessToken,
    refreshToken,
  };
}

/**
 * Rota el Refresh Token en una transacción atómica: revoca el anterior y emite un par nuevo.
 */
export async function refreshUserSession(rawRefreshToken) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    throw new AppError('No se proporcionó un refresh token válido.', 401);
  }

  const payload = verifyRefreshToken(rawRefreshToken);
  const incomingHash = hashToken(rawRefreshToken);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT rt.id, rt.usuario_id, rt.expires_at, rt.revoked,
              u.nombre, u.email, u.rol, u.activo
       FROM refresh_tokens rt
       JOIN usuarios u ON u.id = rt.usuario_id
       WHERE rt.token_hash = $1
       FOR UPDATE OF rt`,
      [incomingHash]
    );

    const tokenRow = rows[0];
    if (!tokenRow || tokenRow.revoked) {
      throw new AppError('Sesión inválida o revocada. Iniciá sesión nuevamente.', 401);
    }

    if (new Date(tokenRow.expires_at) <= new Date()) {
      await client.query(
        'UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1',
        [tokenRow.id]
      );
      await client.query('COMMIT');
      throw new AppError('La sesión expiró. Iniciá sesión nuevamente.', 401);
    }

    if (!tokenRow.activo || Number(tokenRow.usuario_id) !== Number(payload.sub)) {
      await client.query(
        'UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1',
        [tokenRow.id]
      );
      await client.query('COMMIT');
      throw new AppError('Cuenta desactivada o sesión no válida.', 403);
    }

    // Revocar el refresh token actual (rotación de un solo uso)
    await client.query(
      'UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1',
      [tokenRow.id]
    );

    const user = {
      id: Number(tokenRow.usuario_id),
      nombre: tokenRow.nombre,
      email: tokenRow.email,
      rol: tokenRow.rol,
    };

    const accessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    const newTokenHash = hashToken(newRefreshToken);
    const expiresAt = getRefreshExpiryDate();

    await client.query(
      `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at, revoked)
       VALUES ($1, $2, $3, FALSE)`,
      [user.id, newTokenHash, expiresAt]
    );

    await client.query('COMMIT');

    return {
      user,
      accessToken,
      refreshToken: newRefreshToken,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Revoca el Refresh Token en base de datos al cerrar sesión.
 */
export async function logoutUserSession(rawRefreshToken) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  await pool.query(
    'UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1 AND revoked = FALSE',
    [tokenHash]
  );
}

/**
 * Obtiene los datos actualizados del administrador autenticado.
 */
export async function getCurrentUser(userId) {
  const { rows } = await pool.query(
    `SELECT id, nombre, email, rol, activo
     FROM usuarios
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  const userRow = rows[0];
  if (!userRow || !userRow.activo) {
    throw new AppError('Usuario no encontrado o desactivado.', 401);
  }

  return formatUser(userRow);
}
