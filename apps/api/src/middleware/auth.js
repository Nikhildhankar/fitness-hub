import { db } from '../db/db.js';
import { findSession } from '../auth/sessions.js';
import { config } from '../config/env.js';

export const COOKIE_NAME = config.NODE_ENV === 'production' ? '__Host-session' : 'session_id';

/**
 * Extracts and resolves session token from cookie, attaching req.session and req.user.
 */
export async function authenticate(req, _res, next) {
  try {
    const sessionToken = req.cookies ? req.cookies[COOKIE_NAME] || req.cookies['session_id'] : null;

    if (sessionToken) {
      const session = await findSession(db, sessionToken);
      if (session) {
        req.session = session;
        req.user = session.user;
        req.userId = session.user.id;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Guards routes requiring an authenticated user.
 */
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Authentication required'
    });
  }
  next();
}

/**
 * Guards routes requiring a specific user role.
 * @param {string|string[]} allowedRoles
 */
export function requireRole(allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role) && req.user.role !== 'admin') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Insufficient permissions'
      });
    }

    next();
  };
}

/**
 * Helper to set secure session cookie and client-readable csrf_token cookie.
 */
export function setSessionCookie(res, sessionToken, csrfToken = null) {
  const isProd = config.NODE_ENV === 'production';
  res.cookie(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 14 * 24 * 60 * 60 * 1000
  });

  if (csrfToken) {
    res.cookie('csrf_token', csrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 14 * 24 * 60 * 60 * 1000
    });
  }
}

/**
 * Helper to clear session cookie and csrf cookie.
 */
export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.clearCookie('session_id', { path: '/' });
  res.clearCookie('csrf_token', { path: '/' });
}
