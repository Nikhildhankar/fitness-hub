import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { db, sql } from '../db/db.js';
import { hashPassword, verifyPassword, dummyHash } from '../auth/password.js';
import { createAuthToken, consumeAuthToken } from '../auth/tokens.js';
import { createUserKey, getUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, generateDataKey } from '../crypto/envelope.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../mailer/mailer.js';
import { requireAuth, setSessionCookie } from '../middleware/auth.js';
import { handleReauth, requireReauth } from '../middleware/reauth.js';
import { revokeAllUserSessions, createSession } from '../auth/sessions.js';
import { handleLogin, handleLogout, handleCsrfToken } from './session.js';
import {
  registerLimiter,
  loginLimiter,
  loginIpLimiter,
  forgotPasswordLimiter,
  resendVerificationLimiter,
  sensitiveAuthLimiter
} from '../middleware/rate-limit.js';

export const authRouter = Router();

// GET /api/v1/auth/csrf — Pre-flight CSRF token cookie & payload
authRouter.get('/csrf', handleCsrfToken);

// POST /api/v1/auth/login — OpenAPI contract parity
authRouter.post('/login', loginIpLimiter, loginLimiter, handleLogin);

// POST /api/v1/auth/logout — OpenAPI contract parity
authRouter.post('/logout', handleLogout);

// POST /api/v1/auth/reauth — SECURITY S-18: re-authenticate before sensitive actions
authRouter.post('/reauth', requireAuth, sensitiveAuthLimiter, handleReauth);

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128)
});

// POST /api/v1/auth/change-password — SECURITY S-18, S-13
authRouter.post(
  '/change-password',
  requireAuth,
  sensitiveAuthLimiter,
  requireReauth(10),
  async (req, res, next) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          code: 'VALIDATION_ERROR',
          message: 'Invalid password format (minimum 10 characters required)',
          errors: parsed.error.format()
        });
      }

      const { currentPassword, newPassword } = parsed.data;
      const userId = req.user.id;

      const userResult = await sql`
      SELECT password_hash FROM users WHERE id = ${userId} AND deleted_at IS NULL
    `.execute(db);

      if (userResult.rows.length === 0) {
        return res.status(404).json({ code: 'NOT_FOUND', message: 'User not found' });
      }

      const valid = await verifyPassword(userResult.rows[0].password_hash, currentPassword);
      if (!valid) {
        return res
          .status(401)
          .json({ code: 'INVALID_CREDENTIALS', message: 'Current password incorrect' });
      }

      const newHash = await hashPassword(newPassword);

      await sql`
      UPDATE users SET password_hash = ${newHash} WHERE id = ${userId}
    `.execute(db);

      if (req.session?.id) {
        await revokeAllUserSessions(db, userId, req.session.id);
      }

      return res.status(200).json({
        code: 'PASSWORD_CHANGED',
        message: 'Password changed successfully'
      });
    } catch (err) {
      next(err);
    }
  }
);

const changeEmailSchema = z.object({
  newEmail: z.string().email()
});

// POST /api/v1/auth/change-email — PRD F1.3, SECURITY S-18
authRouter.post('/change-email', requireAuth, requireReauth(10), async (req, res, next) => {
  try {
    const parsed = changeEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid new email address',
        errors: parsed.error.format()
      });
    }

    const { newEmail } = parsed.data;
    const userId = req.user.id;

    // Check if new email is already in use
    const existing = await sql`
      SELECT id FROM users WHERE email = ${newEmail} AND id != ${userId}
    `.execute(db);

    if (existing.rows.length > 0) {
      return res.status(409).json({
        code: 'EMAIL_IN_USE',
        message: 'That email address is already in use.'
      });
    }

    // Generate token and send verification email
    const token = await createAuthToken(db, userId, 'verify_email', 1440);
    await sendVerificationEmail(newEmail, token);

    return res.status(200).json({
      code: 'EMAIL_VERIFICATION_SENT',
      message:
        'A verification link has been sent to your new email address. Your current email remains active until verified.'
    });
  } catch (err) {
    next(err);
  }
});

const changeDobSchema = z.object({
  newDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD')
});

// POST /api/v1/auth/change-dob — PRD F1.5, SECURITY A3, S-18
authRouter.post('/change-dob', requireAuth, requireReauth(10), async (req, res, next) => {
  try {
    const parsed = changeDobSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid date of birth format (must be YYYY-MM-DD)',
        errors: parsed.error.format()
      });
    }

    const { newDob } = parsed.data;
    const age = calculateAge(newDob);

    // Strict 18+ Gate (A3)
    if (age < 18) {
      return res.status(400).json({
        code: 'UNDERAGE',
        message: 'Under-18 changes are prohibited. Previous date of birth kept.'
      });
    }

    const { keyId, dek } = await getUserKey(db, req.user.id);
    const dobEnc = encryptEnvelope(newDob, dek, keyId);

    await sql`
      UPDATE users SET dob_enc = ${dobEnc} WHERE id = ${req.user.id}
    `.execute(db);

    return res.status(200).json({
      code: 'DOB_UPDATED',
      message: 'Date of birth updated successfully.'
    });
  } catch (err) {
    next(err);
  }
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(128),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),

  displayName: z.string().optional()
});

const verifyEmailSchema = z.object({
  token: z.string().min(32)
});

const forgotPasswordSchema = z.object({
  email: z.string().email()
});

const resetPasswordSchema = z.object({
  token: z.string().min(32),
  newPassword: z.string().min(10).max(128)
});

/**
 * Calculates full age in years.
 */
function calculateAge(dobStr) {
  const birthDate = new Date(dobStr);
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const monthDiff = now.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

// POST /api/v1/auth/register
authRouter.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid registration input',
        errors: parsed.error.format()
      });
    }

    const { email, password, dob, displayName } = parsed.data;

    // Strict Age Gate (>18)
    const age = calculateAge(dob);
    if (age < 18) {
      return res.status(400).json({
        code: 'UNDERAGE',
        message: 'Users must be at least 18 years of age to register.'
      });
    }

    // Check existing email
    const existing = await sql`
      SELECT id FROM users WHERE email = ${email}
    `.execute(db);

    if (existing.rows.length > 0) {
      return res.status(409).json({
        code: 'ACCOUNT_EXISTS',
        message: 'An account with this email already exists. Please log in.'
      });
    }

    const userId = crypto.randomUUID();
    const keyId = crypto.randomUUID();
    const dek = generateDataKey();

    // 1. Encrypt DOB using user's DEK (SECURITY S-51)
    const dobEnc = encryptEnvelope(dob, dek, keyId);

    // 2. Hash password with Argon2id (SECURITY S-10)
    const passwordHash = await hashPassword(password);

    // 3. Insert user as verified directly
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name, email_verified_at)
      VALUES (${userId}, ${email}, ${passwordHash}, ${dobEnc}, ${displayName || null}, now())
    `.execute(db);

    // 4. Save wrapped DEK into user_data_keys
    await createUserKey(db, userId, { keyId, dek });

    // 5. Create session immediately and set session cookie
    const { sessionToken, csrfToken } = await createSession(db, userId, req);
    setSessionCookie(res, sessionToken, csrfToken);

    // 6. Optionally trigger welcome email in background (non-blocking)
    try {
      const token = await createAuthToken(db, userId, 'verify_email', 1440);
      sendVerificationEmail(email, token).catch(() => {});
    } catch (_err) {
      // Ignore background email failure
    }

    return res.status(201).json({
      code: 'REGISTERED',
      message: 'Account created successfully.',
      user: {
        id: userId,
        email,
        displayName: displayName || null,
        role: 'user'
      },
      csrfToken
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/verify-email
authRouter.post('/verify-email', sensitiveAuthLimiter, async (req, res, next) => {
  try {
    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid verification token'
      });
    }

    const userId = await consumeAuthToken(db, parsed.data.token, 'verify_email');

    await sql`
      UPDATE users
      SET email_verified_at = now()
      WHERE id = ${userId}
    `.execute(db);

    return res.status(200).json({
      code: 'VERIFIED',
      message: 'Email verified successfully. You may now log in.'
    });
  } catch (err) {
    if (err.name === 'TokenInvalidError') {
      return res.status(400).json({
        code: 'TOKEN_INVALID',
        message: err.message
      });
    }
    next(err);
  }
});

const resendVerificationSchema = z.object({
  email: z.string().email()
});

// POST /api/v1/auth/resend-verification — PRD F1.2, Brief Phase 1
authRouter.post('/resend-verification', resendVerificationLimiter, async (req, res, next) => {
  try {
    const parsed = resendVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid email address'
      });
    }

    const { email } = parsed.data;

    const userResult = await sql`
      SELECT id, email_verified_at FROM users WHERE email = ${email} AND deleted_at IS NULL
    `.execute(db);

    if (userResult.rows.length > 0 && !userResult.rows[0].email_verified_at) {
      const token = await createAuthToken(db, userResult.rows[0].id, 'verify_email', 1440);
      await sendVerificationEmail(email, token);
    }

    // Zero user enumeration response (SECURITY S-14)
    return res.status(200).json({
      code: 'VERIFICATION_RESENT',
      message: 'If an unverified account exists with that email, a verification link has been sent.'
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/forgot-password
authRouter.post('/forgot-password', forgotPasswordLimiter, async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid email address'
      });
    }

    const { email } = parsed.data;

    const userResult = await sql`
      SELECT id FROM users
      WHERE email = ${email} AND deleted_at IS NULL
    `.execute(db);

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      const token = await createAuthToken(db, user.id, 'reset_password', 30);
      await sendPasswordResetEmail(email, token);
    } else {
      // Equalize CPU processing time to prevent timing attacks
      await dummyHash();
    }

    // Zero-enumeration response (SECURITY S-14)
    return res.status(200).json({
      code: 'OK',
      message: 'If an account exists with that email, a password reset link has been sent.'
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/reset-password
authRouter.post('/reset-password', sensitiveAuthLimiter, async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid reset payload'
      });
    }

    const { token, newPassword } = parsed.data;

    const userId = await consumeAuthToken(db, token, 'reset_password');
    const newHash = await hashPassword(newPassword);

    await sql`
      UPDATE users
      SET password_hash = ${newHash}
      WHERE id = ${userId}
    `.execute(db);

    // Revoke all active sessions on password reset (SECURITY S-13)
    await sql`
      UPDATE auth_sessions
      SET revoked_at = now()
      WHERE user_id = ${userId} AND revoked_at IS NULL
    `.execute(db);

    return res.status(200).json({
      code: 'PASSWORD_RESET',
      message: 'Password updated successfully. Please log in with your new password.'
    });
  } catch (err) {
    if (err.name === 'TokenInvalidError') {
      return res.status(400).json({
        code: 'TOKEN_INVALID',
        message: err.message
      });
    }
    next(err);
  }
});
