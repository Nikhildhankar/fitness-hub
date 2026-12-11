import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import { detectNewRecords, evaluatePainGuidance, classify } from '@fitness-hub/rules';

const router = express.Router();

const sessionInputSchema = z.object({
  clientId: z.string().uuid(),
  planId: z.string().uuid().nullable().optional(),
  startedAt: z.string().datetime(),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  planSnapshot: z.record(z.any()).nullable().optional()
});

const sessionPatchSchema = z.object({
  status: z.enum(['in_progress', 'paused', 'finished', 'abandoned']).optional(),
  notes: z.string().max(2000).optional()
});

const setInputSchema = z
  .object({
    clientId: z.string().uuid(),
    exerciseId: z.string().uuid().nullable().optional(),
    customExerciseId: z.string().uuid().nullable().optional(),
    setIndex: z.number().int().min(0).max(100),
    reps: z.number().int().min(0).max(500).nullable().optional(),
    weightKg: z.number().min(0).max(1000).nullable().optional(),
    durationSeconds: z.number().int().min(0).max(86400).nullable().optional(),
    rpe: z.number().min(1).max(10).nullable().optional(),
    isWarmup: z.boolean().default(false)
  })
  .refine(
    (data) => {
      const hasEx = Boolean(data.exerciseId);
      const hasCustom = Boolean(data.customExerciseId);
      return hasEx !== hasCustom;
    },
    { message: 'Must provide either exerciseId or customExerciseId, but not both' }
  );

const setPatchSchema = z.object({
  reps: z.number().int().min(0).max(500).nullable().optional(),
  weightKg: z.number().min(0).max(1000).nullable().optional(),
  durationSeconds: z.number().int().min(0).max(86400).nullable().optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
  isWarmup: z.boolean().optional()
});

const finishSchema = z.object({
  finishedAt: z.string().datetime().optional(),
  perceivedEffort: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(2000).optional()
});

const painInputSchema = z.object({
  clientId: z.string().uuid(),
  kind: z
    .enum(['pain_button', 'check_in_before', 'check_in_after', 'flare_up'])
    .default('pain_button'),
  pain: z.number().int().min(0).max(10),
  region: z.string().optional(),
  sensation: z.array(z.string()).optional().default([]),
  exerciseId: z.string().uuid().nullable().optional(),
  injuryId: z.string().uuid().nullable().optional(),
  note: z.string().max(500).optional()
});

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

// All endpoints require authentication
router.use(requireAuth);

/**
 * GET /api/v1/sessions
 * List workout sessions with optional date range and cursor pagination.
 */
router.get('/', async (req, res, next) => {
  try {
    const { from, to, cursor, limit: limitQuery } = req.query;
    const limit = Math.min(100, Math.max(1, parseInt(limitQuery, 10) || 20));

    let query = `
      SELECT id, client_id AS "clientId", plan_id AS "planId", status,
             started_at AS "startedAt", finished_at AS "finishedAt",
             local_date AS "localDate", perceived_effort AS "perceivedEffort",
             plan_snapshot AS "planSnapshot",
             updated_at AS "updatedAt"
      FROM workout_sessions
      WHERE user_id = $1
    `;
    const params = [req.user.id];

    if (from) {
      params.push(from);
      query += ` AND local_date >= $${params.length}`;
    }

    if (to) {
      params.push(to);
      query += ` AND local_date <= $${params.length}`;
    }

    if (cursor) {
      const decodedCursor = Buffer.from(cursor, 'base64').toString('utf-8');
      params.push(decodedCursor);
      query += ` AND started_at < $${params.length}`;
    }

    query += ` ORDER BY started_at DESC LIMIT $${params.length + 1}`;
    params.push(limit + 1);

    const { rows } = await pool.query(query, params);
    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;

    const nextCursor =
      hasNext && items.length > 0
        ? Buffer.from(items[items.length - 1].startedAt.toISOString()).toString('base64')
        : null;

    return res.status(200).json({
      items,
      nextCursor
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sessions
 * Start a session (idempotent by Idempotency-Key and clientId).
 */
router.post('/', async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'];
    if (idempotencyKey && z.string().uuid().safeParse(idempotencyKey).success) {
      const { rows: keyRows } = await pool.query(
        `SELECT response_status, response_body
         FROM idempotency_keys
         WHERE user_id = $1 AND key = $2`,
        [req.user.id, idempotencyKey]
      );
      if (keyRows.length > 0) {
        return res.status(keyRows[0].response_status).json(keyRows[0].response_body);
      }
    }

    const parsed = sessionInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: parsed.error.message,
        errors: parsed.error.errors
      });
    }

    const { clientId, planId, startedAt, localDate } = parsed.data;

    // Check existing by user_id and client_id
    const { rows: existingRows } = await pool.query(
      `SELECT id, client_id AS "clientId", plan_id AS "planId", status,
              started_at AS "startedAt", finished_at AS "finishedAt",
              local_date AS "localDate", perceived_effort AS "perceivedEffort",
              plan_snapshot AS "planSnapshot"
       FROM workout_sessions
       WHERE user_id = $1 AND client_id = $2`,
      [req.user.id, clientId]
    );

    if (existingRows.length > 0) {
      const existing = existingRows[0];
      const responseData = { ...existing, sets: [] };
      return res.status(201).json(responseData);
    }

    // Recheck plan safety before starting session (PRD 5.1, Task C)
    if (planId) {
      const { rows: planItemRows } = await pool.query(
        `SELECT pi.exercise_id
         FROM plan_items pi
         WHERE pi.plan_id = $1 AND pi.user_id = $2 AND pi.exercise_id IS NOT NULL`,
        [planId, req.user.id]
      );

      if (planItemRows.length > 0) {
        const exIds = planItemRows.map((r) => r.exercise_id);
        const { rows: exModels } = await pool.query(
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
           WHERE e.id = ANY($1::uuid[])
           GROUP BY e.id`,
          [exIds]
        );

        const [injuriesRes, rulesRes] = await Promise.all([
          pool.query(
            `SELECT id, area, side, severity, status, clinician_confirmed, resolved_on
             FROM injuries
             WHERE user_id = $1 AND (status IN ('active', 'recovering') OR (status = 'resolved' AND resolved_on >= now() - interval '56 days'))`,
            [req.user.id]
          ),
          pool.query(`SELECT * FROM injury_rule WHERE status = 'published'`)
        ]);

        const blockedList = [];
        for (const model of exModels) {
          const cls = classify(model, injuriesRes.rows, rulesRes.rows);
          if (cls.action === 'block') {
            blockedList.push({
              exerciseId: model.id,
              reason: cls.reasons.join('; ') || 'Blocked by active injury'
            });
          }
        }

        if (blockedList.length > 0) {
          return res.status(422).json({
            code: 'rule_violation',
            message:
              'Cannot start session: one or more exercises in this plan are blocked by active injury rules. Remove or substitute them before starting.',
            blocked: blockedList
          });
        }
      }
    }

    let planSnapshot = parsed.data.planSnapshot || null;
    if (planId && !planSnapshot) {
      const { rows: pRows } = await pool.query(
        `SELECT wp.id, wp.name, wp.origin,
                COALESCE(
                  json_agg(
                    json_build_object(
                      'id', pi.id,
                      'exerciseId', pi.exercise_id,
                      'customExerciseId', pi.custom_exercise_id,
                      'section', pi.section,
                      'position', pi.position,
                      'prescription', pi.prescription
                    ) ORDER BY pi.section, pi.position
                  ) FILTER (WHERE pi.id IS NOT NULL), '[]'
                ) as items
         FROM workout_plans wp
         LEFT JOIN plan_items pi ON wp.id = pi.plan_id
         WHERE wp.id = $1 AND wp.user_id = $2
         GROUP BY wp.id`,
        [planId, req.user.id]
      );
      if (pRows.length > 0) {
        planSnapshot = {
          planId: pRows[0].id,
          name: pRows[0].name,
          origin: pRows[0].origin,
          items: pRows[0].items,
          snapshottedAt: new Date().toISOString()
        };
      }
    }

    const { rows: newRows } = await pool.query(
      `INSERT INTO workout_sessions (user_id, client_id, plan_id, status, started_at, local_date, plan_snapshot)
       VALUES ($1, $2, $3, 'in_progress', $4, $5, $6)
       RETURNING id, client_id AS "clientId", plan_id AS "planId", status,
                 started_at AS "startedAt", finished_at AS "finishedAt",
                 local_date AS "localDate", perceived_effort AS "perceivedEffort",
                 plan_snapshot AS "planSnapshot"`,
      [
        req.user.id,
        clientId,
        planId || null,
        startedAt,
        localDate,
        planSnapshot ? JSON.stringify(planSnapshot) : null
      ]
    );

    const created = { ...newRows[0], sets: [] };

    if (idempotencyKey && z.string().uuid().safeParse(idempotencyKey).success) {
      await pool.query(
        `INSERT INTO idempotency_keys (user_id, key, method, path, response_status, response_body)
         VALUES ($1, $2, $3, $4, 201, $5)
         ON CONFLICT (user_id, key) DO NOTHING`,
        [req.user.id, idempotencyKey, req.method, req.path, JSON.stringify(created)]
      );
    }

    return res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/sessions/:id
 * Retrieve session detail and all associated non-deleted sets.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const { rows: sessRows } = await pool.query(
      `SELECT id, client_id AS "clientId", plan_id AS "planId", status,
              started_at AS "startedAt", finished_at AS "finishedAt",
              local_date AS "localDate", perceived_effort AS "perceivedEffort",
              plan_snapshot AS "planSnapshot",
              notes_enc
       FROM workout_sessions
       WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );

    if (sessRows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const session = sessRows[0];
    let notes = null;
    if (session.notes_enc) {
      try {
        const { dek } = await getOrInitUserKey(req.user.id);
        notes = decryptEnvelope(session.notes_enc, dek).toString('utf8');
      } catch (e) {
        notes = null;
      }
    }

    const { rows: setRows } = await pool.query(
      `SELECT id, client_id AS "clientId", exercise_id AS "exerciseId",
              custom_exercise_id AS "customExerciseId", set_index AS "setIndex",
              reps, weight_kg AS "weightKg", duration_s AS "durationSeconds",
              rpe, is_warmup AS "isWarmup", created_at AS "createdAt"
       FROM exercise_sets
       WHERE session_id = $1 AND user_id = $2 AND deleted_at IS NULL
       ORDER BY set_index ASC`,
      [id, req.user.id]
    );

    const formattedSets = setRows.map((s) => ({
      ...s,
      weightKg: s.weightKg !== null ? parseFloat(s.weightKg) : null,
      rpe: s.rpe !== null ? parseFloat(s.rpe) : null
    }));

    return res.status(200).json({
      id: session.id,
      clientId: session.clientId,
      planId: session.planId,
      status: session.status,
      startedAt: session.startedAt,
      finishedAt: session.finishedAt,
      localDate: session.localDate,
      perceivedEffort: session.perceivedEffort,
      planSnapshot: session.planSnapshot || null,
      notes,
      sets: formattedSets
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/sessions/:id
 * Pause, resume, or abandon session, or update notes.
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const parsed = sessionPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: parsed.error.message });
    }

    const updates = [];
    const params = [id, req.user.id];

    if (parsed.data.status !== undefined) {
      params.push(parsed.data.status);
      updates.push(`status = $${params.length}`);
    }

    if (parsed.data.notes !== undefined) {
      const { keyId, dek } = await getOrInitUserKey(req.user.id);
      const notesEnc = encryptEnvelope(Buffer.from(parsed.data.notes, 'utf8'), dek, keyId);
      params.push(notesEnc);
      updates.push(`notes_enc = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'No fields to update' });
    }

    updates.push(`updated_at = now()`);

    const { rows } = await pool.query(
      `UPDATE workout_sessions
       SET ${updates.join(', ')}
       WHERE id = $1 AND user_id = $2
       RETURNING id, client_id AS "clientId", plan_id AS "planId", status,
                 started_at AS "startedAt", finished_at AS "finishedAt",
                 local_date AS "localDate", perceived_effort AS "perceivedEffort"`,
      params
    );

    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    return res.status(200).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sessions/:id/sets
 * Append a set (idempotent by clientId).
 */
router.post('/:id/sets', async (req, res, next) => {
  try {
    const { id: sessionId } = req.params;
    if (!z.string().uuid().safeParse(sessionId).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    // Verify session belongs to user
    const { rows: sessRows } = await pool.query(
      `SELECT id FROM workout_sessions WHERE id = $1 AND user_id = $2`,
      [sessionId, req.user.id]
    );

    if (sessRows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const idempotencyKey = req.headers['idempotency-key'];
    if (idempotencyKey && z.string().uuid().safeParse(idempotencyKey).success) {
      const { rows: keyRows } = await pool.query(
        `SELECT response_status, response_body
         FROM idempotency_keys
         WHERE user_id = $1 AND key = $2`,
        [req.user.id, idempotencyKey]
      );
      if (keyRows.length > 0) {
        return res.status(keyRows[0].response_status).json(keyRows[0].response_body);
      }
    }

    const parsed = setInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: parsed.error.message,
        errors: parsed.error.errors
      });
    }

    const {
      clientId,
      exerciseId,
      customExerciseId,
      setIndex,
      reps,
      weightKg,
      durationSeconds,
      rpe,
      isWarmup
    } = parsed.data;

    // Check existing by user_id and client_id
    const { rows: existingRows } = await pool.query(
      `SELECT id, client_id AS "clientId", session_id AS "sessionId",
              exercise_id AS "exerciseId", custom_exercise_id AS "customExerciseId",
              set_index AS "setIndex", reps, weight_kg AS "weightKg",
              duration_s AS "durationSeconds", rpe, is_warmup AS "isWarmup",
              created_at AS "createdAt"
       FROM exercise_sets
       WHERE user_id = $1 AND client_id = $2`,
      [req.user.id, clientId]
    );

    if (existingRows.length > 0) {
      const s = existingRows[0];
      const record = {
        ...s,
        weightKg: s.weightKg !== null ? parseFloat(s.weightKg) : null,
        rpe: s.rpe !== null ? parseFloat(s.rpe) : null
      };
      return res.status(201).json(record);
    }

    // Server recheck: blocked exercises return 422 rule_violation (PRD 5.1, Task C)
    if (exerciseId) {
      const { rows: exRows } = await pool.query(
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
         WHERE e.id = $1
         GROUP BY e.id`,
        [exerciseId]
      );

      if (exRows.length > 0) {
        const exerciseModel = exRows[0];
        const [injuriesRes, rulesRes] = await Promise.all([
          pool.query(
            `SELECT id, area, side, severity, status, clinician_confirmed, resolved_on
             FROM injuries
             WHERE user_id = $1 AND (status IN ('active', 'recovering') OR (status = 'resolved' AND resolved_on >= now() - interval '56 days'))`,
            [req.user.id]
          ),
          pool.query(`SELECT * FROM injury_rule WHERE status = 'published'`)
        ]);

        const cls = classify(exerciseModel, injuriesRes.rows, rulesRes.rows);
        if (cls.action === 'block') {
          return res.status(422).json({
            code: 'rule_violation',
            message: `Exercise is blocked by an active injury rule: ${cls.reasons.join('; ')}`,
            blocked: [{ exerciseId, reason: cls.reasons.join('; ') || 'Blocked by active injury' }]
          });
        }
      }
    }

    const { rows: newRows } = await pool.query(
      `INSERT INTO exercise_sets (
         user_id, client_id, session_id, exercise_id, custom_exercise_id,
         set_index, reps, weight_kg, duration_s, rpe, is_warmup
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, client_id AS "clientId", session_id AS "sessionId",
                 exercise_id AS "exerciseId", custom_exercise_id AS "customExerciseId",
                 set_index AS "setIndex", reps, weight_kg AS "weightKg",
                 duration_s AS "durationSeconds", rpe, is_warmup AS "isWarmup",
                 created_at AS "createdAt"`,
      [
        req.user.id,
        clientId,
        sessionId,
        exerciseId || null,
        customExerciseId || null,
        setIndex,
        reps !== undefined && reps !== null ? reps : null,
        weightKg !== undefined && weightKg !== null ? weightKg : null,
        durationSeconds !== undefined && durationSeconds !== null ? durationSeconds : null,
        rpe !== undefined && rpe !== null ? rpe : null,
        isWarmup || false
      ]
    );

    const s = newRows[0];
    const created = {
      ...s,
      weightKg: s.weightKg !== null ? parseFloat(s.weightKg) : null,
      rpe: s.rpe !== null ? parseFloat(s.rpe) : null
    };

    if (idempotencyKey && z.string().uuid().safeParse(idempotencyKey).success) {
      await pool.query(
        `INSERT INTO idempotency_keys (user_id, key, method, path, response_status, response_body)
         VALUES ($1, $2, $3, $4, 201, $5)
         ON CONFLICT (user_id, key) DO NOTHING`,
        [req.user.id, idempotencyKey, req.method, req.path, JSON.stringify(created)]
      );
    }

    return res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/sessions/:id/sets/:setId
 * Update set reps, weight, duration, or rpe.
 */
router.patch('/:id/sets/:setId', async (req, res, next) => {
  try {
    const { id: sessionId, setId } = req.params;
    if (
      !z.string().uuid().safeParse(sessionId).success ||
      !z.string().uuid().safeParse(setId).success
    ) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Set not found' });
    }

    const parsed = setPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: parsed.error.message });
    }

    const updates = [];
    const params = [setId, sessionId, req.user.id];

    if (parsed.data.reps !== undefined) {
      params.push(parsed.data.reps);
      updates.push(`reps = $${params.length}`);
    }

    if (parsed.data.weightKg !== undefined) {
      params.push(parsed.data.weightKg);
      updates.push(`weight_kg = $${params.length}`);
    }

    if (parsed.data.durationSeconds !== undefined) {
      params.push(parsed.data.durationSeconds);
      updates.push(`duration_s = $${params.length}`);
    }

    if (parsed.data.rpe !== undefined) {
      params.push(parsed.data.rpe);
      updates.push(`rpe = $${params.length}`);
    }

    if (parsed.data.isWarmup !== undefined) {
      params.push(parsed.data.isWarmup);
      updates.push(`is_warmup = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'No fields to update' });
    }

    const { rows } = await pool.query(
      `UPDATE exercise_sets
       SET ${updates.join(', ')}
       WHERE id = $1 AND session_id = $2 AND user_id = $3 AND deleted_at IS NULL
       RETURNING id, client_id AS "clientId", session_id AS "sessionId",
                 exercise_id AS "exerciseId", custom_exercise_id AS "customExerciseId",
                 set_index AS "setIndex", reps, weight_kg AS "weightKg",
                 duration_s AS "durationSeconds", rpe, is_warmup AS "isWarmup",
                 created_at AS "createdAt"`,
      params
    );

    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Set not found' });
    }

    const s = rows[0];
    return res.status(200).json({
      ...s,
      weightKg: s.weightKg !== null ? parseFloat(s.weightKg) : null,
      rpe: s.rpe !== null ? parseFloat(s.rpe) : null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/v1/sessions/:id/sets/:setId
 * Tombstone a set (soft-delete).
 */
router.delete('/:id/sets/:setId', async (req, res, next) => {
  try {
    const { id: sessionId, setId } = req.params;
    if (
      !z.string().uuid().safeParse(sessionId).success ||
      !z.string().uuid().safeParse(setId).success
    ) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Set not found' });
    }

    const { rowCount } = await pool.query(
      `UPDATE exercise_sets
       SET deleted_at = now()
       WHERE id = $1 AND session_id = $2 AND user_id = $3 AND deleted_at IS NULL`,
      [setId, sessionId, req.user.id]
    );

    if (rowCount === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Set not found' });
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sessions/:id/finish
 * Finish a session and calculate summary.
 */
router.post('/:id/finish', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const parsed = finishSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: parsed.error.message });
    }

    const finishedAt = parsed.data.finishedAt || new Date().toISOString();
    const perceivedEffort =
      parsed.data.perceivedEffort !== undefined ? parsed.data.perceivedEffort : null;

    let notesEnc = null;
    if (parsed.data.notes) {
      const { keyId, dek } = await getOrInitUserKey(req.user.id);
      notesEnc = encryptEnvelope(Buffer.from(parsed.data.notes, 'utf8'), dek, keyId);
    }

    const { rows } = await pool.query(
      `UPDATE workout_sessions
       SET status = 'finished',
           finished_at = $1,
           perceived_effort = COALESCE($2, perceived_effort),
           notes_enc = COALESCE($3, notes_enc),
           updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING id, client_id AS "clientId", plan_id AS "planId", status,
                 started_at AS "startedAt", finished_at AS "finishedAt",
                 local_date AS "localDate", perceived_effort AS "perceivedEffort"`,
      [finishedAt, perceivedEffort, notesEnc, id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    // Calculate new PRs for this session
    const { rows: sessionSets } = await pool.query(
      `SELECT exercise_id AS "exerciseId", reps, weight_kg AS "weightKg", is_warmup AS "isWarmup"
       FROM exercise_sets
       WHERE session_id = $1 AND user_id = $2 AND deleted_at IS NULL AND is_warmup = false AND exercise_id IS NOT NULL`,
      [id, req.user.id]
    );

    const exerciseMap = new Map();
    for (const set of sessionSets) {
      if (!exerciseMap.has(set.exerciseId)) {
        exerciseMap.set(set.exerciseId, []);
      }
      exerciseMap.get(set.exerciseId).push(set);
    }

    const allNewRecords = [];
    for (const [exId, sets] of exerciseMap.entries()) {
      const { rows: histRows } = await pool.query(
        `SELECT MAX(weight_kg) as "maxWeight", MAX(reps) as "maxReps",
                MAX(weight_kg * (1 + reps / 30.0)) as "max1RM",
                MAX(weight_kg * reps) as "maxVolume"
         FROM exercise_sets
         WHERE user_id = $1 AND exercise_id = $2 AND session_id != $3 AND deleted_at IS NULL AND is_warmup = false`,
        [req.user.id, exId, id]
      );
      const hist = histRows[0] || {};
      const { newRecords } = detectNewRecords({
        historicalRecords: {
          maxWeightKg: hist.maxWeight ? parseFloat(hist.maxWeight) : 0,
          maxReps: hist.maxReps ? parseInt(hist.maxReps, 10) : 0,
          estimated1RM: hist.max1RM ? parseFloat(hist.max1RM) : 0,
          maxVolume: hist.maxVolume ? parseFloat(hist.maxVolume) : 0
        },
        sets,
        exerciseId: exId
      });
      allNewRecords.push(...newRecords);
    }

    return res.status(200).json({
      ...rows[0],
      newRecords: allNewRecords
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sessions/:id/pain
 * One-tap pain button: immediately pauses session, performs triage, logs event if consented.
 */
router.post('/:id/pain', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const parsed = painInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: parsed.error.message,
        errors: parsed.error.errors
      });
    }

    // 1. Immediately pause the active session
    const { rows: sessRows } = await pool.query(
      `UPDATE workout_sessions
       SET status = 'paused', updated_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, req.user.id]
    );

    if (sessRows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    // 2. Perform clinical triage rules
    const triage = evaluatePainGuidance({
      pain: parsed.data.pain,
      region: parsed.data.region,
      sensation: parsed.data.sensation
    });

    // 3. Check health_data consent
    const { rows: consentRows } = await pool.query(
      `SELECT granted FROM consent_ledger
       WHERE user_id = $1 AND type = 'health_data'
       ORDER BY at DESC LIMIT 1`,
      [req.user.id]
    );
    const hasConsent = consentRows.length > 0 && consentRows[0].granted;

    let eventId = null;
    if (hasConsent) {
      let noteEnc = null;
      if (parsed.data.note) {
        const { keyId, dek } = await getOrInitUserKey(req.user.id);
        noteEnc = encryptEnvelope(Buffer.from(parsed.data.note, 'utf8'), dek, keyId);
      }

      const { rows: eventRows } = await pool.query(
        `INSERT INTO pain_events (
           user_id, client_id, session_id, exercise_id, injury_id,
           kind, pain_0_10, region, sensation, guidance_shown, note_enc
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::body_region, $9, $10, $11)
         ON CONFLICT (user_id, client_id) DO UPDATE SET guidance_shown = EXCLUDED.guidance_shown
         RETURNING id`,
        [
          req.user.id,
          parsed.data.clientId,
          id,
          parsed.data.exerciseId || null,
          parsed.data.injuryId || null,
          parsed.data.kind,
          parsed.data.pain,
          parsed.data.region || null,
          parsed.data.sensation && parsed.data.sensation.length > 0 ? parsed.data.sensation : null,
          triage.guidance,
          noteEnc
        ]
      );
      eventId = eventRows[0].id;
    }

    return res.status(200).json({
      id: eventId,
      guidance: triage.guidance,
      message: triage.summary,
      safetyEventId: eventId,
      stored: hasConsent
    });
  } catch (err) {
    next(err);
  }
});

export default router;
