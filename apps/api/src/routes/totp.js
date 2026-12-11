import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { db, sql } from '../db/db.js';
import {
  generateTotpSecret,
  generateTotpUri,
  verifyTotpCode,
  generateRecoveryCodes
} from '../auth/totp.js';
import { verifyPassword } from '../auth/password.js';
import { getUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import { createSession } from '../auth/sessions.js';
import { requireAuth, setSessionCookie } from '../middleware/auth.js';
import { requireReauth } from '../middleware/reauth.js';
import { totpVerifyLimiter, sensitiveAuthLimiter } from '../middleware/rate-limit.js';

export const totpRouter = Router();

const enableSchema = z.object({
  secret: z.string().min(16),
  code: z.string().length(6)
});

const verifySchema = z.object({
  userId: z.string().uuid(),
  code: z.string().length(6).optional(),
  recoveryCode: z.string().optional()
});

const disableSchema = z.object({
  password: z.string().min(1),
  code: z.string().length(6)
});

// POST /api/v1/totp/setup
totpRouter.post('/setup', requireAuth, (req, res) => {
  const secret = generateTotpSecret();
  const uri = generateTotpUri(req.user.email, secret);

  return res.status(200).json({
    secret,
    uri
  });
});

// POST /api/v1/totp/enable
totpRouter.post('/enable', requireAuth, async (req, res, next) => {
  try {
    const parsed = enableSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid TOTP enable payload'
      });
    }

    const { secret, code } = parsed.data;

    const isValid = verifyTotpCode(secret, code);
    if (!isValid) {
      return res.status(400).json({
        code: 'INVALID_TOTP_CODE',
        message: 'Invalid two-factor authentication code'
      });
    }

    // Encrypt TOTP secret using user's DEK (SECURITY S-15)
    const { keyId, dek } = await getUserKey(db, req.user.id);
    const secretEnc = encryptEnvelope(secret, dek, keyId);

    // Generate 10 single-use recovery codes
    const { rawCodes, hashedCodes } = generateRecoveryCodes(10);

    // Clear any previous recovery codes and insert new ones
    await sql`DELETE FROM recovery_codes WHERE user_id = ${req.user.id}`.execute(db);

    for (const hash of hashedCodes) {
      await sql`
        INSERT INTO recovery_codes (user_id, code_hash)
        VALUES (${req.user.id}, ${hash})
      `.execute(db);
    }

    // Enable TOTP on user record
    await sql`
      UPDATE users
      SET totp_secret_enc = ${secretEnc}, totp_enabled = true
      WHERE id = ${req.user.id}
    `.execute(db);

    return res.status(200).json({
      code: 'TOTP_ENABLED',
      message: 'Two-factor authentication enabled successfully',
      recoveryCodes: rawCodes
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/totp/verify (Used during 2FA login challenge)
totpRouter.post('/verify', totpVerifyLimiter, async (req, res, next) => {
  try {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid 2FA challenge payload'
      });
    }

    const { userId, code, recoveryCode } = parsed.data;

    const userResult = await sql`
      SELECT id, email, display_name, role, totp_enabled, totp_secret_enc
      FROM users
      WHERE id = ${userId} AND deleted_at IS NULL
    `.execute(db);

    if (userResult.rows.length === 0 || !userResult.rows[0].totp_enabled) {
      return res.status(400).json({
        code: 'INVALID_CHALLENGE',
        message: 'Invalid two-factor challenge'
      });
    }

    const user = userResult.rows[0];

    if (code) {
      // Standard TOTP code path
      const { dek } = await getUserKey(db, user.id);
      const secret = decryptEnvelope(user.totp_secret_enc, dek);

      const isValid = verifyTotpCode(secret, code);
      if (!isValid) {
        return res.status(401).json({
          code: 'INVALID_2FA',
          message: 'Invalid two-factor authentication code'
        });
      }
    } else if (recoveryCode) {
      // Recovery code path
      const codeHash = crypto
        .createHash('sha256')
        .update(recoveryCode.trim().toUpperCase())
        .digest();

      const updateResult = await sql`
        UPDATE recovery_codes
        SET used_at = now()
        WHERE user_id = ${userId}
          AND code_hash = ${codeHash}
          AND used_at IS NULL
        RETURNING id
      `.execute(db);

      if (updateResult.rows.length === 0) {
        return res.status(401).json({
          code: 'INVALID_RECOVERY_CODE',
          message: 'Invalid or already used recovery code'
        });
      }
    } else {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Must provide either code or recoveryCode'
      });
    }

    // Successful 2FA verification: issue session and cookie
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
});

// POST /api/v1/totp/disable — SECURITY S-18: requires recent re-auth
totpRouter.post(
  '/disable',
  requireAuth,
  sensitiveAuthLimiter,
  requireReauth(10),
  async (req, res, next) => {
    try {
      const parsed = disableSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          code: 'VALIDATION_ERROR',
          message: 'Invalid disable request'
        });
      }

      const { password, code } = parsed.data;

      const userResult = await sql`
      SELECT password_hash, totp_enabled, totp_secret_enc
      FROM users
      WHERE id = ${req.user.id}
    `.execute(db);

      const user = userResult.rows[0];

      // Re-authenticate password (SECURITY S-15, S-18)
      const isPasswordValid = await verifyPassword(user.password_hash, password);
      if (!isPasswordValid) {
        return res.status(401).json({
          code: 'INVALID_PASSWORD',
          message: 'Incorrect password'
        });
      }

      // Verify current TOTP code before disabling
      const { dek } = await getUserKey(db, req.user.id);
      const secret = decryptEnvelope(user.totp_secret_enc, dek);

      const isValid = verifyTotpCode(secret, code);
      if (!isValid) {
        return res.status(401).json({
          code: 'INVALID_2FA',
          message: 'Invalid two-factor code'
        });
      }

      // Disable 2FA and delete recovery codes
      await sql`
      UPDATE users
      SET totp_enabled = false, totp_secret_enc = NULL
      WHERE id = ${req.user.id}
    `.execute(db);

      await sql`
      DELETE FROM recovery_codes
      WHERE user_id = ${req.user.id}
    `.execute(db);

      return res.status(200).json({
        code: 'TOTP_DISABLED',
        message: 'Two-factor authentication disabled'
      });
    } catch (err) {
      next(err);
    }
  }
);
