import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import { BODY_REGIONS } from '@fitness-hub/shared';
import { classify } from '@fitness-hub/rules';

const router = Router();

// 28 days in milliseconds for the 4-week stale review check
const STALE_THRESHOLD_MS = 28 * 24 * 60 * 60 * 1000;

const injuryInputSchema = z.object({
  area: z.enum(BODY_REGIONS),
  side: z.enum(['left', 'right', 'both', 'na']).default('na'),
  onsetOn: z.string().optional().nullable(),
  cause: z.string().max(500).optional().nullable(),
  severity: z.number().int().min(0).max(10),
  diagnosis: z.string().max(500).optional().nullable(),
  clinicianConfirmed: z.boolean().default(false),
  notes: z.string().max(2000).optional().nullable(),
  status: z.enum(['active', 'recovering', 'resolved']).default('active')
});

const injuryPatchSchema = z.object({
  side: z.enum(['left', 'right', 'both', 'na']).optional(),
  onsetOn: z.string().optional().nullable(),
  cause: z.string().max(500).optional().nullable(),
  severity: z.number().int().min(0).max(10).optional(),
  diagnosis: z.string().max(500).optional().nullable(),
  clinicianConfirmed: z.boolean().optional(),
  notes: z.string().max(2000).optional().nullable(),
  status: z.enum(['active', 'recovering', 'resolved']).optional()
});

const injuryUpdateInputSchema = z.object({
  severity: z.number().int().min(0).max(10).optional().nullable(),
  status: z.enum(['active', 'recovering', 'resolved']).optional().nullable(),
  note: z.string().max(1000).optional().nullable()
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
 * Decrypts envelope buffer safely; returns null if empty or corrupt.
 */
function safeDecrypt(buf, dek) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  try {
    return decryptEnvelope(buf, dek);
  } catch (e) {
    return null;
  }
}

/**
 * Format injury row into OpenAPI-compliant object.
 */
function formatInjury(row, dek) {
  const cause = safeDecrypt(row.cause_enc, dek);
  const diagnosis = safeDecrypt(row.diagnosis_enc, dek);
  const notes = safeDecrypt(row.notes_enc, dek);

  const lastReviewedAt = new Date(row.last_reviewed_at);
  const isStale =
    row.status !== 'resolved' && Date.now() - lastReviewedAt.getTime() > STALE_THRESHOLD_MS;

  return {
    id: row.id,
    area: row.area,
    side: row.side,
    onsetOn: row.onset_on ? row.onset_on.toISOString().slice(0, 10) : null,
    cause,
    severity: row.severity,
    diagnosis,
    clinicianConfirmed: row.clinician_confirmed,
    notes,
    status: row.status,
    lastReviewedAt: row.last_reviewed_at ? new Date(row.last_reviewed_at).toISOString() : null,
    staleCheckInDue: isStale,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null
  };
}

/**
 * Format injury update record.
 */
function formatUpdateRecord(row, dek) {
  const note = safeDecrypt(row.note_enc, dek);
  return {
    id: row.id,
    at: row.at ? new Date(row.at).toISOString() : null,
    severity: row.severity !== null && row.severity !== undefined ? row.severity : null,
    status: row.status || null,
    note
  };
}

// All endpoints require authentication and health_data consent
router.use(requireAuth, requireConsent('health_data'));

/**
 * GET /api/v1/injuries
 * List all injuries for authenticated user, with decrypted health notes and stale status.
 */
router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const { dek } = await getOrInitUserKey(req.user.id);

    let query = `
      SELECT *
      FROM injuries
      WHERE user_id = $1
    `;
    const params = [req.user.id];

    if (status) {
      params.push(status);
      query += ` AND status = $2`;
    }

    query += ` ORDER BY created_at DESC`;

    const { rows } = await pool.query(query, params);
    const injuries = rows.map((r) => formatInjury(r, dek));

    return res.status(200).json(injuries);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/injuries
 * Log a new injury with envelope-encrypted diagnostic notes.
 */
router.post('/', async (req, res, next) => {
  try {
    const parsed = injuryInputSchema.parse(req.body);
    const { keyId, dek } = await getOrInitUserKey(req.user.id);

    const causeEnc = parsed.cause ? encryptEnvelope(parsed.cause, dek, keyId) : null;
    const diagnosisEnc = parsed.diagnosis ? encryptEnvelope(parsed.diagnosis, dek, keyId) : null;
    const notesEnc = parsed.notes ? encryptEnvelope(parsed.notes, dek, keyId) : null;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const insertRes = await client.query(
        `INSERT INTO injuries (
          user_id, area, side, onset_on, cause_enc, severity, diagnosis_enc,
          clinician_confirmed, notes_enc, status, last_reviewed_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now()
        ) RETURNING *`,
        [
          req.user.id,
          parsed.area,
          parsed.side,
          parsed.onsetOn || null,
          causeEnc,
          parsed.severity,
          diagnosisEnc,
          parsed.clinicianConfirmed,
          notesEnc,
          parsed.status
        ]
      );

      const created = insertRes.rows[0];

      // Insert initial record in append-only injury_update
      await client.query(
        `INSERT INTO injury_update (
          user_id, injury_id, severity, status, note_enc
        ) VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, created.id, parsed.severity, parsed.status, notesEnc]
      );

      await client.query('COMMIT');
      return res.status(201).json(formatInjury(created, dek));
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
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

/**
 * GET /api/v1/injuries/:id
 * Injury detail with full update history.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { dek } = await getOrInitUserKey(req.user.id);

    const injuryRes = await pool.query(`SELECT * FROM injuries WHERE id = $1 AND user_id = $2`, [
      id,
      req.user.id
    ]);

    if (injuryRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
    }

    const updatesRes = await pool.query(
      `SELECT * FROM injury_update WHERE injury_id = $1 AND user_id = $2 ORDER BY at DESC`,
      [id, req.user.id]
    );

    const injury = formatInjury(injuryRes.rows[0], dek);
    const updates = updatesRes.rows.map((r) => formatUpdateRecord(r, dek));

    return res.status(200).json({ injury, updates });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/injuries/:id
 * Edit injury details; automatically refreshes last_reviewed_at and appends an audit update.
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsed = injuryPatchSchema.parse(req.body);
    const { keyId, dek } = await getOrInitUserKey(req.user.id);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existingRes = await client.query(
        `SELECT * FROM injuries WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [id, req.user.id]
      );

      if (existingRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
      }

      const existing = existingRes.rows[0];

      const newSide = parsed.side !== undefined ? parsed.side : existing.side;
      const newOnsetOn = parsed.onsetOn !== undefined ? parsed.onsetOn : existing.onset_on;
      const newSeverity = parsed.severity !== undefined ? parsed.severity : existing.severity;
      const newConfirmed =
        parsed.clinicianConfirmed !== undefined
          ? parsed.clinicianConfirmed
          : existing.clinician_confirmed;
      const newStatus = parsed.status !== undefined ? parsed.status : existing.status;
      const resolvedOn = newStatus === 'resolved' ? existing.resolved_on || new Date() : null;

      const newCauseEnc =
        parsed.cause !== undefined
          ? parsed.cause
            ? encryptEnvelope(parsed.cause, dek, keyId)
            : null
          : existing.cause_enc;

      const newDiagEnc =
        parsed.diagnosis !== undefined
          ? parsed.diagnosis
            ? encryptEnvelope(parsed.diagnosis, dek, keyId)
            : null
          : existing.diagnosis_enc;

      const newNotesEnc =
        parsed.notes !== undefined
          ? parsed.notes
            ? encryptEnvelope(parsed.notes, dek, keyId)
            : null
          : existing.notes_enc;

      const updateRes = await client.query(
        `UPDATE injuries SET
          side = $1,
          onset_on = $2,
          severity = $3,
          clinician_confirmed = $4,
          status = $5,
          resolved_on = $6,
          cause_enc = $7,
          diagnosis_enc = $8,
          notes_enc = $9,
          last_reviewed_at = now()
        WHERE id = $10 AND user_id = $11
        RETURNING *`,
        [
          newSide,
          newOnsetOn,
          newSeverity,
          newConfirmed,
          newStatus,
          resolvedOn,
          newCauseEnc,
          newDiagEnc,
          newNotesEnc,
          id,
          req.user.id
        ]
      );

      // Append update audit row
      await client.query(
        `INSERT INTO injury_update (
          user_id, injury_id, severity, status, note_enc
        ) VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, id, newSeverity, newStatus, newNotesEnc]
      );

      await client.query('COMMIT');
      return res.status(200).json(formatInjury(updateRes.rows[0], dek));
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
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

/**
 * DELETE /api/v1/injuries/:id
 * Delete an injury and cascading updates.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleteRes = await pool.query(
      `DELETE FROM injuries WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, req.user.id]
    );

    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/injuries/:id/updates
 * Append an update record to an injury and touch last_reviewed_at.
 */
router.post('/:id/updates', async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsed = injuryUpdateInputSchema.parse(req.body);
    const { keyId, dek } = await getOrInitUserKey(req.user.id);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existingRes = await client.query(
        `SELECT * FROM injuries WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [id, req.user.id]
      );

      if (existingRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
      }

      const existing = existingRes.rows[0];
      const newSeverity =
        parsed.severity !== undefined && parsed.severity !== null
          ? parsed.severity
          : existing.severity;
      const newStatus = parsed.status || existing.status;
      const noteEnc = parsed.note ? encryptEnvelope(parsed.note, dek, keyId) : null;

      // Update parent injury status/severity and refresh last_reviewed_at
      await client.query(
        `UPDATE injuries SET
          severity = $1,
          status = $2,
          last_reviewed_at = now()
        WHERE id = $3 AND user_id = $4`,
        [newSeverity, newStatus, id, req.user.id]
      );

      const updateRes = await client.query(
        `INSERT INTO injury_update (
          user_id, injury_id, severity, status, note_enc
        ) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.id, id, newSeverity, newStatus, noteEnc]
      );

      await client.query('COMMIT');
      return res.status(201).json(formatUpdateRecord(updateRes.rows[0], dek));
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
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

/**
 * GET /api/v1/injuries/:id/exercise-effects
 * Evaluates pure rules classification engine against library exercises for this specific injury.
 */
router.get('/:id/exercise-effects', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action: actionFilter } = req.query;

    const injuryRes = await pool.query(`SELECT * FROM injuries WHERE id = $1 AND user_id = $2`, [
      id,
      req.user.id
    ]);

    if (injuryRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
    }

    const injury = injuryRes.rows[0];

    // Fetch published library exercises with tags
    const { rows: exercises } = await pool.query(
      `SELECT e.id, e.slug, e.name, e.difficulty, e.movement_pattern, e.is_loaded,
              COALESCE(
                json_agg(
                  json_build_object('region', et.region, 'region_role', et.region_role)
                ) FILTER (WHERE et.region IS NOT NULL), '[]'
              ) as body_regions,
              COALESCE(
                array_agg(et.stress_tag) FILTER (WHERE et.stress_tag IS NOT NULL), '{}'
              ) as stress_tags
       FROM exercises e
       LEFT JOIN exercise_tag et ON e.id = et.exercise_id
       WHERE e.status = 'published'
       GROUP BY e.id`
    );

    // Fetch published rules
    const { rows: rules } = await pool.query(
      `SELECT * FROM injury_rule WHERE status = 'published'`
    );

    const items = [];

    for (const ex of exercises) {
      const cls = classify(ex, [injury], rules);

      if (actionFilter && cls.action !== actionFilter) {
        continue;
      }

      items.push({
        exercise: {
          id: ex.id,
          slug: ex.slug,
          name: ex.name,
          difficulty: ex.difficulty,
          movementPattern: ex.movement_pattern,
          isLoaded: ex.is_loaded
        },
        effect: {
          action: cls.action,
          reasons: (cls.reasons || []).map((r) => ({
            ruleId: null,
            text: r,
            modifyTo: cls.modifyTo || null,
            modifyNote: cls.modifyNote || null
          }))
        }
      });
    }

    return res.status(200).json({
      items,
      nextCursor: null
    });
  } catch (err) {
    next(err);
  }
});

export default router;
