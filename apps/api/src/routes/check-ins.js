import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import { evaluateReadiness, computeProgressSummary } from '@fitness-hub/rules';

const router = Router();

const measurementsSchema = z
  .object({
    waistCm: z.number().min(0).max(300).optional(),
    chestCm: z.number().min(0).max(300).optional(),
    hipCm: z.number().min(0).max(300).optional(),
    armCm: z.number().min(0).max(100).optional(),
    thighCm: z.number().min(0).max(200).optional()
  })
  .optional()
  .nullable();

const checkInInputSchema = z.object({
  weightKg: z.number().min(20).max(500).optional().nullable(),
  measurements: measurementsSchema,
  energy: z.number().int().min(1).max(5).optional().nullable(),
  pain: z.number().int().min(0).max(10).optional().nullable(),
  injuryStatus: z
    .array(
      z.object({
        injuryId: z.string().uuid(),
        severity: z.number().int().min(0).max(10).optional().nullable(),
        status: z.enum(['active', 'recovering', 'resolved']).optional().nullable()
      })
    )
    .optional()
    .nullable(),
  note: z.string().max(1000).optional().nullable()
});

const readinessInputSchema = z.object({
  onDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD date format'),
  sleep: z.number().int().min(1).max(5),
  soreness: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5)
});

/**
 * Helper to fetch or initialize user's DEK.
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
 * Decrypts envelope safely; returns parsed value or null.
 */
function safeDecryptJson(buf, dek) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  try {
    const raw = decryptEnvelope(buf, dek);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeDecryptString(buf, dek) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  try {
    return decryptEnvelope(buf, dek);
  } catch {
    return null;
  }
}

function formatDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date) {
    const year = val.getFullYear();
    const month = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(val).slice(0, 10);
}

/**
 * Helper to format a check_in database row into the OpenAPI CheckIn model.
 */
function formatCheckInRow(row, dek, photos = []) {
  const weekStartStr = formatDateOnly(row.week_start);

  const weightKg = safeDecryptJson(row.weight_kg_enc, dek);
  const measurements = safeDecryptJson(row.measurements_enc, dek);
  const injuryStatus = safeDecryptJson(row.injury_status_enc, dek);
  const note = safeDecryptString(row.note_enc, dek);

  return {
    id: row.id,
    weekStart: weekStartStr,
    weightKg: typeof weightKg === 'number' ? weightKg : null,
    measurements: measurements || null,
    energy: row.energy ?? null,
    pain: row.pain_0_10 ?? null,
    injuryStatus: injuryStatus || [],
    note: note || null,
    photos: photos.map((p) => ({
      id: p.id,
      weekStart: weekStartStr,
      angle: p.angle,
      createdAt: p.created_at instanceof Date ? p.created_at.toISOString() : p.created_at
    })),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

/**
 * GET /checkins or /
 * List user check-ins, paginated with cursor.
 */
router.get(
  ['/', '/checkins'],
  requireAuth,
  requireConsent('health_data'),
  async (req, res, next) => {
    try {
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
      const before = req.query.before;

      const { dek } = await getOrInitUserKey(req.user.id);

      let queryText = `
      SELECT id, week_start::text AS week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, injury_status_enc, note_enc, created_at
      FROM check_ins
      WHERE user_id = $1
    `;
      const params = [req.user.id];

      if (before) {
        params.push(before);
        queryText += ` AND week_start < $${params.length}`;
      }

      params.push(limit + 1);
      queryText += ` ORDER BY week_start DESC LIMIT $${params.length}`;

      const { rows } = await pool.query(queryText, params);
      const hasMore = rows.length > limit;
      const itemsRows = hasMore ? rows.slice(0, limit) : rows;

      // Load photo references for these check-ins
      const checkInIds = itemsRows.map((r) => r.id);
      const photosByCheckIn = new Map();
      if (checkInIds.length > 0) {
        const { rows: photoRows } = await pool.query(
          `SELECT id, check_in_id, angle, created_at
         FROM progress_photos
         WHERE user_id = $1 AND check_in_id = ANY($2::uuid[])`,
          [req.user.id, checkInIds]
        );
        for (const p of photoRows) {
          if (!photosByCheckIn.has(p.check_in_id)) {
            photosByCheckIn.set(p.check_in_id, []);
          }
          photosByCheckIn.get(p.check_in_id).push(p);
        }
      }

      const items = itemsRows.map((r) => formatCheckInRow(r, dek, photosByCheckIn.get(r.id) || []));
      const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].weekStart : null;

      return res.status(200).json({
        items,
        nextCursor
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /readiness
 * Daily readiness check with recommendation.
 * MUST be defined before /:weekStart.
 */
router.put('/readiness', requireAuth, requireConsent('health_data'), async (req, res, next) => {
  try {
    const body = readinessInputSchema.parse(req.body);

    await pool.query(
      `INSERT INTO readiness_entries (user_id, on_date, sleep, soreness, energy)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, on_date)
       DO UPDATE SET
         sleep = EXCLUDED.sleep,
         soreness = EXCLUDED.soreness,
         energy = EXCLUDED.energy`,
      [req.user.id, body.onDate, body.sleep, body.soreness, body.energy]
    );

    const result = evaluateReadiness({
      sleep: body.sleep,
      soreness: body.soreness,
      energy: body.energy
    });

    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid readiness input',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * GET /progress/summary
 * Objective progress trends ("Is it working?").
 * MUST be defined before /:weekStart.
 */
router.get(
  '/progress/summary',
  requireAuth,
  requireConsent('health_data'),
  async (req, res, next) => {
    try {
      const weeks = Math.min(Math.max(parseInt(req.query.weeks, 10) || 8, 2), 52);
      const { dek } = await getOrInitUserKey(req.user.id);

      // Fetch check-ins
      const { rows: checkInRows } = await pool.query(
        `SELECT id, week_start::text AS week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, note_enc, created_at
       FROM check_ins
       WHERE user_id = $1
       ORDER BY week_start ASC`,
        [req.user.id]
      );

      const checkIns = checkInRows.map((r) => formatCheckInRow(r, dek));

      // Fetch completed sessions
      const { rows: sessionRows } = await pool.query(
        `SELECT id, started_at, finished_at, status
       FROM workout_sessions
       WHERE user_id = $1 AND status = 'finished'
       ORDER BY started_at ASC`,
        [req.user.id]
      );

      // Check user mindset_mode
      const { rows: userRows } = await pool.query(`SELECT mindset_mode FROM users WHERE id = $1`, [
        req.user.id
      ]);
      const mindsetMode = userRows.length > 0 ? Boolean(userRows[0].mindset_mode) : false;

      const summary = computeProgressSummary({
        checkIns,
        sessions: sessionRows,
        mindsetMode,
        weeks
      });

      return res.status(200).json(summary);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /checkins/:weekStart or /:weekStart
 * Create or update the check-in for a given week.
 */
router.put(
  ['/:weekStart', '/checkins/:weekStart'],
  requireAuth,
  requireConsent('health_data'),
  async (req, res, next) => {
    try {
      const { weekStart } = req.params;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'weekStart must be formatted as YYYY-MM-DD'
        });
      }

      const body = checkInInputSchema.parse(req.body);
      const { keyId, dek } = await getOrInitUserKey(req.user.id);

      // Envelope encrypt sensitive metrics with keyId and dek
      const weightEnc =
        body.weightKg !== undefined && body.weightKg !== null
          ? encryptEnvelope(JSON.stringify(body.weightKg), dek, keyId)
          : null;

      const measurementsEnc = body.measurements
        ? encryptEnvelope(JSON.stringify(body.measurements), dek, keyId)
        : null;

      const injuryStatusEnc = body.injuryStatus
        ? encryptEnvelope(JSON.stringify(body.injuryStatus), dek, keyId)
        : null;

      const noteEnc = body.note ? encryptEnvelope(body.note, dek, keyId) : null;

      // Upsert check_in
      const { rows } = await pool.query(
        `INSERT INTO check_ins (user_id, week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, injury_status_enc, note_enc)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, week_start)
       DO UPDATE SET
         weight_kg_enc = COALESCE(EXCLUDED.weight_kg_enc, check_ins.weight_kg_enc),
         measurements_enc = COALESCE(EXCLUDED.measurements_enc, check_ins.measurements_enc),
         energy = COALESCE(EXCLUDED.energy, check_ins.energy),
         pain_0_10 = COALESCE(EXCLUDED.pain_0_10, check_ins.pain_0_10),
         injury_status_enc = COALESCE(EXCLUDED.injury_status_enc, check_ins.injury_status_enc),
         note_enc = COALESCE(EXCLUDED.note_enc, check_ins.note_enc)
       RETURNING id, week_start::text AS week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, injury_status_enc, note_enc, created_at`,
        [
          req.user.id,
          weekStart,
          weightEnc,
          measurementsEnc,
          body.energy ?? null,
          body.pain ?? null,
          injuryStatusEnc,
          noteEnc
        ]
      );

      const checkInRow = rows[0];

      // Fetch any photos for this week
      const { rows: photoRows } = await pool.query(
        `SELECT id, check_in_id, angle, created_at
       FROM progress_photos
       WHERE user_id = $1 AND week_start = $2`,
        [req.user.id, weekStart]
      );

      const formatted = formatCheckInRow(checkInRow, dek, photoRows);
      return res.status(200).json(formatted);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'Invalid check-in parameters',
          errors: err.issues || err.errors
        });
      }
      next(err);
    }
  }
);

/**
 * GET /checkins/:weekStart or /:weekStart
 * Retrieve check-in for a specific week.
 */
router.get(
  ['/:weekStart', '/checkins/:weekStart'],
  requireAuth,
  requireConsent('health_data'),
  async (req, res, next) => {
    try {
      const { weekStart } = req.params;
      const { dek } = await getOrInitUserKey(req.user.id);

      const { rows } = await pool.query(
        `SELECT id, week_start::text AS week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, injury_status_enc, note_enc, created_at
       FROM check_ins
       WHERE user_id = $1 AND week_start = $2`,
        [req.user.id, weekStart]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: `Check-in for week ${weekStart} not found`
        });
      }

      const { rows: photoRows } = await pool.query(
        `SELECT id, check_in_id, angle, created_at
       FROM progress_photos
       WHERE user_id = $1 AND week_start = $2`,
        [req.user.id, weekStart]
      );

      const formatted = formatCheckInRow(rows[0], dek, photoRows);
      return res.status(200).json(formatted);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
