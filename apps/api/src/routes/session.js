import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, sql } from '../db/db.js';
import { config } from '../config/env.js';
import { verifyPassword, dummyHash } from '../auth/password.js';
import {
  createSession,
  revokeSession
} from '../auth/sessions.js';
import {
  requireAuth,
  setSessionCookie,
  clearSessionCookie
} from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rate-limit.js';

export const sessionRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

/**
 * Generates and issues pre-flight CSRF token cookie and response payload.
 */
export function handleCsrfToken(req, res) {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const isProd = config.NODE_ENV === 'production';
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 14 * 24 * 60 * 60 * 1000
  });

  return res.status(200).json({ csrfToken });
}

/**
 * Unified login handler with Zero-Enumeration (SECURITY S-14) and Argon2id verification.
 */
export async function handleLogin(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid login credentials'
      });
    }

    const { email, password } = parsed.data;

    const result = await sql`
      SELECT id, email, password_hash, display_name, role, email_verified_at, totp_enabled
      FROM users
      WHERE email = ${email} AND deleted_at IS NULL
    `.execute(db);

    if (result.rows.length === 0) {
      await dummyHash();
      return res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    const user = result.rows[0];
    const isPasswordValid = await verifyPassword(user.password_hash, password);

    if (!isPasswordValid) {
      return res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    // Auto-verify user on successful login if not already verified
    if (!user.email_verified_at) {
      await sql`
        UPDATE users SET email_verified_at = now() WHERE id = ${user.id}
      `.execute(db);
    }

    // If TOTP is enabled, issue challenge response
    if (user.totp_enabled) {
      return res.status(200).json({
        code: 'TOTP_REQUIRED',
        message: 'Two-factor authentication code required',
        userId: user.id
      });
    }

    // Create session (SECURITY S-12)
    const { sessionToken, csrfToken } = await createSession(db, user.id, req);
    setSessionCookie(res, sessionToken, csrfToken);

    return res.status(200).json({
      code: 'AUTHENTICATED',
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        role: user.role
      },
      csrfToken
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Revokes current session and clears auth cookies.
 */
export async function handleLogout(req, res, next) {
  try {
    if (req.session) {
      await revokeSession(db, req.session.id, req.user.id);
    }
    clearSessionCookie(res);

    return res.status(200).json({
      code: 'LOGGED_OUT',
      message: 'Logged out successfully'
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/session/csrf
sessionRouter.get('/csrf', handleCsrfToken);

// POST /api/v1/session/login
sessionRouter.post('/login', loginLimiter, handleLogin);

// POST /api/v1/session/logout
sessionRouter.post('/logout', handleLogout);

// GET /api/v1/session/me
sessionRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    let csrfToken = req.cookies?.csrf_token;
    if (!csrfToken && req.session) {
      csrfToken = crypto.randomBytes(32).toString('hex');
      const csrfHash = crypto.createHash('sha256').update(csrfToken).digest();
      await sql`
        UPDATE auth_sessions
        SET csrf_hash = ${csrfHash}
        WHERE id = ${req.session.id}
      `.execute(db);

      const isProd = config.NODE_ENV === 'production';
      res.cookie('csrf_token', csrfToken, {
        httpOnly: false,
        secure: isProd,
        sameSite: 'lax',
        path: '/',
        maxAge: 14 * 24 * 60 * 60 * 1000
      });
    }

    return res.status(200).json({
      user: req.user,
      csrfToken: csrfToken || null
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/session/sessions
sessionRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const result = await sql`
      SELECT 
        id,
        user_agent,
        created_at,
        last_seen_at,
        expires_at,
        (id = ${req.session.id}) AS is_current
      FROM auth_sessions
      WHERE user_id = ${req.user.id}
        AND revoked_at IS NULL
        AND expires_at > now()
      ORDER BY last_seen_at DESC
    `.execute(db);

    return res.status(200).json({
      sessions: result.rows
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/session/sessions — Revoke all other active sessions (PRD F1.7)
sessionRouter.delete('/sessions', requireAuth, async (req, res, next) => {
  try {
    const { revokeAllUserSessions } = await import('../auth/sessions.js');
    await revokeAllUserSessions(db, req.user.id, req.session?.id || null);

    return res.status(200).json({
      code: 'SESSIONS_REVOKED',
      message: 'All other active sessions have been revoked.'
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/session/sessions/:id
sessionRouter.delete('/sessions/:id', requireAuth, async (req, res, next) => {
  try {
    const targetSessionId = req.params.id;
    const revoked = await revokeSession(db, targetSessionId, req.user.id);

    if (!revoked) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Session not found or already revoked'
      });
    }

    if (targetSessionId === req.session.id) {
      clearSessionCookie(res);
    }

    return res.status(200).json({
      code: 'SESSION_REVOKED',
      message: 'Session revoked successfully'
    });
  } catch (err) {
    next(err);
  }
});

