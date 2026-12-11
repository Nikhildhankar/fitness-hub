import { sql } from '../db/db.js';
import { db } from '../db/db.js';
import { verifyPassword } from '../auth/password.js';
import { verifyTotpCode } from '../auth/totp.js';
import { getUserKey } from '../crypto/user-keys.js';
import { decryptEnvelope } from '../crypto/envelope.js';

/**
 * SECURITY S-18: Re-authentication middleware.
 *
 * Requires the user to have re-authenticated (password ± TOTP) within
 * the last `windowMinutes` minutes. Checks `session.reauth_at`.
 *
 * If reauth_at is stale or missing, the client must call
 * POST /api/v1/auth/reauth first.
 *
 * @param {number} windowMinutes  Max age of last reauth (default 10 min)
 */
export function requireReauth(windowMinutes = 10) {
  return (req, res, next) => {
    if (!req.session) {
      return res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Authentication required'
      });
    }

    const reauthAt = req.session.reauthAt;
    const windowMs = windowMinutes * 60 * 1000;

    if (!reauthAt || Date.now() - new Date(reauthAt).getTime() > windowMs) {
      return res.status(403).json({
        code: 'REAUTH_REQUIRED',
        message: `This action requires re-authentication within the last ${windowMinutes} minutes. POST /api/v1/auth/reauth with your password (and TOTP code if enabled).`
      });
    }

    next();
  };
}

/**
 * POST /api/v1/auth/reauth — handler to record re-authentication.
 *
 * Body: { password: string, totpCode?: string }
 * On success, updates session.reauth_at to now() and returns 200.
 * Import and mount this in app.js under '/api/v1/auth'.
 */
export async function handleReauth(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
    }

    const { password, totpCode } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'password is required' });
    }

    // Fetch the user's hashed password
    const result = await sql`
      SELECT password_hash, totp_enabled, totp_secret_enc
      FROM users
      WHERE id = ${req.user.id} AND deleted_at IS NULL
    `.execute(db);

    if (result.rows.length === 0) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication failed' });
    }

    const user = result.rows[0];

    // Verify password
    const { verifyPassword: _vp } = await import('../auth/password.js');
    const passwordOk = await verifyPassword(user.password_hash, password);
    if (!passwordOk) {
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Incorrect password' });
    }

    // Verify TOTP if enabled (SECURITY S-18)
    if (user.totp_enabled) {
      if (!totpCode) {
        return res.status(400).json({
          code: 'TOTP_REQUIRED',
          message: 'Your account has TOTP enabled. Provide totpCode.'
        });
      }

      // Decrypt TOTP secret with user DEK
      let secret = null;
      try {
        const userKey = await getUserKey(db, req.user.id);
        if (userKey && user.totp_secret_enc) {
          secret = decryptEnvelope(user.totp_secret_enc, userKey.dek);
        }
      } catch {
        return res
          .status(500)
          .json({ code: 'INTERNAL_ERROR', message: 'TOTP verification failed' });
      }

      if (!secret || !verifyTotpCode(secret, totpCode)) {
        return res.status(401).json({ code: 'INVALID_TOTP', message: 'Invalid TOTP code' });
      }
    }

    // Record reauth_at on the current session (SECURITY S-18)
    await sql`
      UPDATE auth_sessions
      SET reauth_at = now()
      WHERE id = ${req.session.id}
    `.execute(db);

    // Reflect in current request session for middleware that runs inline
    req.session.reauthAt = new Date();

    return res.status(200).json({ code: 'REAUTH_OK', message: 'Re-authentication successful' });
  } catch (err) {
    next(err);
  }
}
