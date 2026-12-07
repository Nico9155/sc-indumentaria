import {
  loginUser,
  refreshUserSession,
  logoutUserSession,
  getCurrentUser,
} from '../services/auth.service.js';
import {
  REFRESH_COOKIE_NAME,
  getRefreshCookieOptions,
} from '../utils/jwt.js';

export async function login(req, res) {
  const { email, password } = req.body || {};
  const { user, accessToken, refreshToken } = await loginUser({ email, password });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  res.json({
    status: 'ok',
    user,
    accessToken,
    refreshToken,
  });
}

export async function refresh(req, res) {
  const incomingToken =
    req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

  const { user, accessToken, refreshToken } =
    await refreshUserSession(incomingToken);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  res.json({
    status: 'ok',
    user,
    accessToken,
    refreshToken,
  });
}

export async function logout(req, res) {
  const incomingToken =
    req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

  await logoutUserSession(incomingToken);

  const { maxAge: _maxAge, ...clearOpts } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);

  res.json({
    status: 'ok',
    message: 'Sesión cerrada correctamente.',
  });
}

export async function me(req, res) {
  const user = await getCurrentUser(req.user.id);

  res.json({
    status: 'ok',
    user,
  });
}
