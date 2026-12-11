import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';

const router = Router();

const conditionItemSchema = z.object({
  name: z.string().min(1).max(120),
  confirmedByClinician: z.boolean()
});

const surgeryItemSchema = z.object({
  name: z.string().min(1).max(120),
  year: z.number().int().min(1950).max(2100).optional()
});

const healthProfileInputSchema = z.object({
  conditions: z.array(conditionItemSchema).max(50),
  surgeries: z.array(surgeryItemSchema).max(50)
});

/**
 * Helper to get or create a user's DEK.
 */
async function getOrInitUserKey(userId) {
  try {
    return await getUserKey(pool, userId);
  } catch (err) {
    if (err.code === 'KEY_NOT_FOUND') {
      return await createUserKey(pool, userId);
    }
    throw err;
  }
}

/**
 * Safely decrypts and parses JSON; returns empty array if missing/invalid.
 */
function safeDecryptJson(buf, dek) {
  if (!buf || !Buffer.isBuffer(buf)) return [];
  try {
    const raw = decryptEnvelope(buf, dek);
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

// All endpoints require authentication and health_data consent
router.use(requireAuth, requireConsent('health_data'));

/**
 * GET /api/v1/health-profile
 * Retrieve user's decrypted health profile.
 */
router.get('/', async (req, res, next) => {
  try {
    const { dek } = await getOrInitUserKey(req.user.id);

    const { rows } = await pool.query(
      `SELECT conditions_enc, surgeries_enc, updated_at
       FROM health_profile
       WHERE user_id = $1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        conditions: [],
        surgeries: []
      });
    }

    const row = rows[0];
    const conditions = safeDecryptJson(row.conditions_enc, dek);
    const surgeries = safeDecryptJson(row.surgeries_enc, dek);

    return res.status(200).json({
      conditions,
      surgeries
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/v1/health-profile
 * Replace or set the user's envelope-encrypted health profile.
 */
router.put('/', async (req, res, next) => {
  try {
    const parsed = healthProfileInputSchema.parse(req.body);
    const { keyId, dek } = await getOrInitUserKey(req.user.id);

    const conditionsEnc = encryptEnvelope(parsed.conditions, dek, keyId);
    const surgeriesEnc = encryptEnvelope(parsed.surgeries, dek, keyId);

    await pool.query(
      `INSERT INTO health_profile (user_id, conditions_enc, surgeries_enc, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id) DO UPDATE SET
         conditions_enc = EXCLUDED.conditions_enc,
         surgeries_enc = EXCLUDED.surgeries_enc,
         updated_at = now()`,
      [req.user.id, conditionsEnc, surgeriesEnc]
    );

    return res.status(200).json({
      conditions: parsed.conditions,
      surgeries: parsed.surgeries
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: err.message,
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

export default router;
