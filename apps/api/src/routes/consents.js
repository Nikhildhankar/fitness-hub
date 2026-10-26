import { Router } from 'express';
import { z } from 'zod';
import { db, sql } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

export const consentsRouter = Router();

const CONSENT_TYPES = [
  'health_data',
  'photos',
  'ai_coach',
  'ai_context_workouts',
  'ai_context_measurements',
  'ai_context_readiness',
  'ai_context_health_profile',
  'ai_context_injuries',
  'media_upload',
  'reminders',
  'analytics'
];

const updateConsentSchema = z.object({
  type: z.enum(CONSENT_TYPES),
  granted: z.boolean(),
  version: z.string().default('1.0')
});

// GET /api/v1/consents
consentsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    // Resolve current status by picking the latest row for each consent type
    const result = await sql`
      SELECT DISTINCT ON (type) type, granted, version, at
      FROM consent_ledger
      WHERE user_id = ${req.user.id}
      ORDER BY type, at DESC
    `.execute(db);

    const consentMap = {};
    for (const type of CONSENT_TYPES) {
      consentMap[type] = false; // Default false
    }

    for (const row of result.rows) {
      consentMap[row.type] = row.granted;
    }

    return res.status(200).json({
      consents: consentMap
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/consents
consentsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const parsed = updateConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid consent submission',
        errors: parsed.error.format()
      });
    }

    const { type, granted, version } = parsed.data;

    // Append-only entry
    await sql`
      INSERT INTO consent_ledger (user_id, type, version, granted)
      VALUES (${req.user.id}, ${type}, ${version}, ${granted})
    `.execute(db);

    return res.status(200).json({
      code: 'CONSENT_RECORDED',
      type,
      granted,
      recordedAt: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
});
