import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';

const router = express.Router();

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

function safeDecryptCriteria(buf, dek) {
  if (!buf) return [];
  try {
    const dec = decryptEnvelope(buf, dek);
    const str = typeof dec === 'string' ? dec : dec.toString('utf8');
    return JSON.parse(str);
  } catch {
    return [];
  }
}

const returnStageInputSchema = z.object({
  rehabPlanId: z.string().uuid(),
  position: z.number().int().min(1).default(1),
  name: z.string().min(1).max(120),
  criteria: z
    .array(
      z.object({
        type: z.string().max(40).optional(),
        value: z.number().optional(),
        label: z.string().min(1).max(200)
      })
    )
    .min(1)
    .max(10),
  enteredBy: z.enum(['user', 'clinician_via_user']).default('user')
});

router.use(requireAuth, requireConsent('health_data'));

/**
 * GET /return-stages
 * Return-to-training stages entered by the user or clinician.
 */
router.get('/', async (req, res, next) => {
  try {
    const { rehabPlanId } = req.query;
    let query = `SELECT * FROM return_stages WHERE user_id = $1`;
    const params = [req.user.id];

    if (rehabPlanId) {
      params.push(rehabPlanId);
      query += ` AND rehab_plan_id = $2`;
    }
    query += ` ORDER BY position ASC, id ASC`;

    const result = await pool.query(query, params);
    const { dek } = await getOrInitUserKey(req.user.id);

    const stages = result.rows.map((r) => ({
      id: r.id,
      rehabPlanId: r.rehab_plan_id,
      position: r.position,
      name: r.name,
      criteria: safeDecryptCriteria(r.criteria_enc, dek),
      enteredBy: r.entered_by,
      confirmedAt: r.confirmed_at ? r.confirmed_at.toISOString() : null
    }));

    return res.status(200).json(stages);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /return-stages
 * Enter a stage (never created by the AI; strictly user or clinician entered).
 */
router.post('/', async (req, res, next) => {
  try {
    const body = returnStageInputSchema.parse(req.body);

    // Verify rehab plan belongs to authenticated user
    const planRes = await pool.query(
      `SELECT id FROM user_rehab_plans WHERE id = $1 AND user_id = $2`,
      [body.rehabPlanId, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const { keyId, dek } = await getOrInitUserKey(req.user.id);
    const criteriaEnc = encryptEnvelope(JSON.stringify(body.criteria), dek, keyId);

    const insertRes = await pool.query(
      `INSERT INTO return_stages (user_id, rehab_plan_id, position, name, criteria_enc, entered_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, rehab_plan_id, position, name, entered_by, confirmed_at`,
      [req.user.id, body.rehabPlanId, body.position, body.name, criteriaEnc, body.enteredBy]
    );

    const r = insertRes.rows[0];
    const createdStage = {
      id: r.id,
      rehabPlanId: r.rehab_plan_id,
      position: r.position,
      name: r.name,
      criteria: body.criteria,
      enteredBy: r.entered_by,
      confirmedAt: r.confirmed_at ? r.confirmed_at.toISOString() : null
    };

    return res.status(201).json(createdStage);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * POST /return-stages/:id/confirm
 * User confirms the stage criteria are met.
 */
router.post('/:id/confirm', async (req, res, next) => {
  try {
    const { id } = req.params;

    const stageRes = await pool.query(
      `SELECT * FROM return_stages WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );

    if (stageRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Return stage not found' });
    }

    const updateRes = await pool.query(
      `UPDATE return_stages
       SET confirmed_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, req.user.id]
    );

    const r = updateRes.rows[0];
    const { dek } = await getOrInitUserKey(req.user.id);

    const confirmedStage = {
      id: r.id,
      rehabPlanId: r.rehab_plan_id,
      position: r.position,
      name: r.name,
      criteria: safeDecryptCriteria(r.criteria_enc, dek),
      enteredBy: r.entered_by,
      confirmedAt: r.confirmed_at ? r.confirmed_at.toISOString() : null
    };

    return res.status(200).json(confirmedStage);
  } catch (err) {
    next(err);
  }
});

export default router;
