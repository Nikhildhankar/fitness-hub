import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { db, sql } from '../db/db.js';
import { hashPassword, dummyHash } from '../auth/password.js';
import { createAuthToken, consumeAuthToken } from '../auth/tokens.js';
import { createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, generateDataKey } from '../crypto/envelope.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../mailer/mailer.js';

export const authRouter = Router();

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
authRouter.post('/register', async (req, res, next) => {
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

    // Check existing email (zero enumeration)
    const existing = await sql`
      SELECT id FROM users WHERE email = ${email}
    `.execute(db);

    if (existing.rows.length > 0) {
      // Return 201 without revealing that the user already exists (S-14)
      return res.status(201).json({
        code: 'REGISTERED',
        message: 'Registration successful. Please check your email to verify your account.'
      });
    }

    const userId = crypto.randomUUID();
    const keyId = crypto.randomUUID();
    const dek = generateDataKey();

    // 1. Encrypt DOB using user's DEK (SECURITY S-51)
    const dobEnc = encryptEnvelope(dob, dek, keyId);

    // 2. Hash password with Argon2id (SECURITY S-10)
    const passwordHash = await hashPassword(password);

    // 3. Insert user first (satisfies foreign key for user_data_keys)
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name)
      VALUES (${userId}, ${email}, ${passwordHash}, ${dobEnc}, ${displayName || null})
    `.execute(db);

    // 4. Save wrapped DEK into user_data_keys
    await createUserKey(db, userId, { keyId, dek });

    // 5. Generate verification token (24-hour TTL)
    const token = await createAuthToken(db, userId, 'verify_email', 1440);

    // 6. Send verification email
    await sendVerificationEmail(email, token);

    return res.status(201).json({
      code: 'REGISTERED',
      message: 'Registration successful. Please check your email to verify your account.'
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/verify-email
authRouter.post('/verify-email', async (req, res, next) => {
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

// POST /api/v1/auth/forgot-password
authRouter.post('/forgot-password', async (req, res, next) => {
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
authRouter.post('/reset-password', async (req, res, next) => {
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
