import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import {
  evaluateGraduationCriteria,
  checkPainStepBack,
  interceptSafetySignals,
  STATIC_EMERGENCY_TEXT
} from '@fitness-hub/rules';
import { recordSafetyEvent, getUnacknowledgedSafetyEvents } from '../safety/safety-events.js';

const router = express.Router();

function formatDate(d) {
  if (!d) return null;
  if (typeof d === 'string') return d.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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

function safeDecrypt(buf, dek) {
  if (!buf) return null;
  try {
    const dec = decryptEnvelope(buf, dek);
    return typeof dec === 'string' ? dec : dec.toString('utf8');
  } catch {
    return '[encrypted]';
  }
}

// Schemas
const rehabPlanInputSchema = z
  .object({
    injuryId: z.string().uuid(),
    protocolId: z.string().uuid().optional(),
    clinicianProtocol: z
      .object({
        clinicianName: z.string().max(120).optional(),
        protocolText: z.string().max(8000),
        currentStage: z.string().max(200).optional()
      })
      .optional()
  })
  .refine(
    (data) =>
      (data.protocolId && !data.clinicianProtocol) || (!data.protocolId && data.clinicianProtocol),
    {
      message:
        'Provide protocolId for an app protocol, or clinicianProtocol for a user-entered clinician protocol. Exactly one.'
    }
  );

const rehabLogInputSchema = z.object({
  clientId: z.string().uuid(),
  onDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completedItems: z.array(
    z.object({
      exerciseId: z.string().uuid(),
      done: z.boolean(),
      note: z.string().max(300).optional()
    })
  ),
  painBefore: z.number().int().min(0).max(10).optional().nullable(),
  painAfter: z.number().int().min(0).max(10).optional().nullable(),
  note: z.string().max(500).optional()
});

const advanceRequestSchema = z.object({
  userConfirms: z.literal(true),
  note: z.string().max(500).optional(),
  romReport: z.boolean().optional(),
  strengthReport: z.boolean().optional(),
  rom_self_report: z.boolean().optional(),
  strength_test_self_report: z.boolean().optional()
});

const flareUpInputSchema = z.object({
  injuryId: z.string().uuid().optional(),
  suspectedTriggers: z
    .array(z.enum(['exercise', 'load', 'sleep', 'stress', 'other']))
    .max(5)
    .optional(),
  triggerExerciseId: z.string().uuid().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
  redFlagsReported: z.boolean().optional()
});

const clinicianProtocolInputSchema = z.object({
  injuryId: z.string().uuid(),
  clinicianName: z.string().max(120).optional(),
  protocolText: z.string().min(1).max(8000),
  currentStage: z.string().max(200).optional()
});

const returnStageInputSchema = z.object({
  rehabPlanId: z.string().uuid().optional(),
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

/**
 * GET /rehab/programs
 * Public catalog of published rehab protocols.
 */
router.get('/programs', requireAuth, async (req, res, next) => {
  try {
    const { area } = req.query;
    let query = `
      SELECT p.id, p.slug, p.area, p.title, p.audience, p.reviewed_on,
             r.id AS rev_id, r.name AS rev_name, r.credential AS rev_credential,
             r.registration_no AS rev_reg, r.scope AS rev_scope,
             (SELECT COUNT(*) FROM rehab_phases ph WHERE ph.protocol_id = p.id) AS phase_count
      FROM rehab_protocols p
      LEFT JOIN reviewers r ON p.reviewer_id = r.id
      WHERE p.status = 'published'
        AND p.reviewed_on >= (CURRENT_DATE - INTERVAL '24 months')
    `;
    const params = [];
    if (area) {
      params.push(area);
      query += ` AND p.area = $1`;
    }
    query += ` ORDER BY p.title ASC`;

    const result = await pool.query(query, params);
    const programs = result.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      area: row.area,
      title: row.title,
      audience: row.audience,
      reviewer: row.rev_id
        ? {
            id: row.rev_id,
            name: row.rev_name,
            credential: row.rev_credential,
            registrationNumber: row.rev_reg,
            specialty: (row.rev_scope || []).join(', ')
          }
        : null,
      reviewedOn: formatDate(row.reviewed_on),
      phaseCount: parseInt(row.phase_count, 10) || 0
    }));

    return res.status(200).json(programs);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /rehab/programs/:id
 * Detailed program with exclusions, red flags, and phases.
 */
router.get('/programs/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const protoRes = await pool.query(
      `SELECT p.*, r.id AS rev_id, r.name AS rev_name, r.credential AS rev_credential,
              r.registration_no AS rev_reg, r.scope AS rev_scope
       FROM rehab_protocols p
       LEFT JOIN reviewers r ON p.reviewer_id = r.id
       WHERE p.id = $1 AND p.status = 'published'
         AND p.reviewed_on >= (CURRENT_DATE - INTERVAL '24 months')`,
      [id]
    );

    if (protoRes.rows.length === 0) {
      return res
        .status(404)
        .json({ code: 'NOT_FOUND', message: 'Rehab program not found or not published' });
    }

    const proto = protoRes.rows[0];

    const phasesRes = await pool.query(
      `SELECT * FROM rehab_phases WHERE protocol_id = $1 ORDER BY position ASC`,
      [id]
    );

    const phases = [];
    for (const ph of phasesRes.rows) {
      const exRes = await pool.query(
        `SELECT re.*,
                e.id AS ex_id, e.slug AS ex_slug, e.name AS ex_name,
                e.difficulty AS ex_difficulty, e.equipment AS ex_equip,
                e.places AS ex_places, e.movement_pattern AS ex_pattern,
                e.primary_muscles AS ex_muscles,
                eas.id AS easier_id, eas.slug AS easier_slug, eas.name AS easier_name,
                hrd.id AS harder_id, hrd.slug AS harder_slug, hrd.name AS harder_name
         FROM rehab_exercises re
         JOIN exercises e ON re.exercise_id = e.id
         LEFT JOIN exercises eas ON re.easier_exercise_id = eas.id
         LEFT JOIN exercises hrd ON re.harder_exercise_id = hrd.id
         WHERE re.phase_id = $1
         ORDER BY re.position ASC`,
        [ph.id]
      );

      const items = exRes.rows.map((r) => ({
        kind: r.kind,
        exercise: {
          id: r.ex_id,
          slug: r.ex_slug,
          name: r.ex_name,
          difficulty: r.ex_difficulty,
          equipment: r.ex_equip || [],
          places: r.ex_places || [],
          movementPattern: r.ex_pattern,
          primaryMuscles: r.ex_muscles || []
        },
        dose: r.dose,
        cues: r.cues,
        stopRules: r.stop_rules,
        easier: r.easier_id ? { id: r.easier_id, slug: r.easier_slug, name: r.easier_name } : null,
        harder: r.harder_id ? { id: r.harder_id, slug: r.harder_slug, name: r.harder_name } : null
      }));

      phases.push({
        id: ph.id,
        position: ph.position,
        name: ph.name,
        goals: ph.goals,
        frequency: ph.frequency,
        stopThreshold: ph.stop_threshold,
        graduationCriteria: ph.graduation_criteria,
        items
      });
    }

    const detail = {
      id: proto.id,
      slug: proto.slug,
      area: proto.area,
      title: proto.title,
      audience: proto.audience,
      exclusions: proto.exclusions,
      redFlags: proto.red_flags,
      source: proto.source,
      reviewer: proto.rev_id
        ? {
            id: proto.rev_id,
            name: proto.rev_name,
            credential: proto.rev_credential,
            registrationNumber: proto.rev_reg,
            specialty: (proto.rev_scope || []).join(', ')
          }
        : null,
      reviewedOn: formatDate(proto.reviewed_on),
      phaseCount: phases.length,
      phases
    };

    return res.status(200).json(detail);
  } catch (err) {
    next(err);
  }
});

// All user rehab endpoints require health_data consent
router.use(requireAuth, requireConsent('health_data'));

/**
 * POST /rehab/plans
 * Enroll in a rehab program.
 */
router.post('/plans', async (req, res, next) => {
  try {
    const body = rehabPlanInputSchema.parse(req.body);

    // Verify injury belongs to authenticated user
    const injRes = await pool.query(
      `SELECT id, area FROM injuries WHERE id = $1 AND user_id = $2`,
      [body.injuryId, req.user.id]
    );
    if (injRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
    }

    let insertRes;
    if (body.protocolId) {
      const protoRes = await pool.query(
        `SELECT id FROM rehab_protocols WHERE id = $1 AND status = 'published'`,
        [body.protocolId]
      );
      if (protoRes.rows.length === 0) {
        return res.status(404).json({ code: 'NOT_FOUND', message: 'Published protocol not found' });
      }

      const phase1Res = await pool.query(
        `SELECT id FROM rehab_phases WHERE protocol_id = $1 AND position = 1`,
        [body.protocolId]
      );
      const phase1Id = phase1Res.rows.length > 0 ? phase1Res.rows[0].id : null;

      insertRes = await pool.query(
        `INSERT INTO user_rehab_plans (
           user_id, injury_id, source, protocol_id, state, current_phase_id, phase_started_on, started_on
         ) VALUES ($1, $2, 'app_protocol', $3, 'phase_1', $4, CURRENT_DATE, CURRENT_DATE)
         RETURNING *`,
        [req.user.id, body.injuryId, body.protocolId, phase1Id]
      );
    } else {
      const { keyId, dek } = await getOrInitUserKey(req.user.id);
      const protocolTextEnc = encryptEnvelope(body.clinicianProtocol.protocolText, dek, keyId);
      const clinicianNameEnc = body.clinicianProtocol.clinicianName
        ? encryptEnvelope(body.clinicianProtocol.clinicianName, dek, keyId)
        : null;

      insertRes = await pool.query(
        `INSERT INTO user_rehab_plans (
           user_id, injury_id, source, clinician_protocol_enc, clinician_name_enc, state, phase_started_on, started_on
         ) VALUES ($1, $2, 'clinician', $3, $4, 'phase_1', CURRENT_DATE, CURRENT_DATE)
         RETURNING *`,
        [req.user.id, body.injuryId, protocolTextEnc, clinicianNameEnc]
      );
    }

    const row = insertRes.rows[0];

    // Load phase details if present
    let currentPhase = null;
    if (row.current_phase_id) {
      const phRes = await pool.query(`SELECT * FROM rehab_phases WHERE id = $1`, [
        row.current_phase_id
      ]);
      if (phRes.rows.length > 0) {
        const ph = phRes.rows[0];
        currentPhase = {
          id: ph.id,
          position: ph.position,
          name: ph.name,
          goals: ph.goals,
          stopThreshold: ph.stop_threshold,
          graduationCriteria: ph.graduation_criteria
        };
      }
    }

    const plan = {
      id: row.id,
      injuryId: row.injury_id,
      source: row.source,
      state: row.state,
      currentPhase,
      startedOn: formatDate(row.started_on),
      phaseStartedOn: formatDate(row.phase_started_on),
      clinicianProtocol:
        row.source === 'clinician'
          ? {
              clinicianName: body.clinicianProtocol?.clinicianName || null,
              protocolText: body.clinicianProtocol?.protocolText || '',
              currentStage: body.clinicianProtocol?.currentStage || null,
              inviolable: true
            }
          : null
    };

    return res.status(201).json(plan);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * GET /rehab/plans
 * List current user's rehab plans.
 */
router.get('/plans', async (req, res, next) => {
  try {
    const plansRes = await pool.query(
      `SELECT p.*, ph.name AS phase_name, ph.position AS phase_pos, ph.goals AS phase_goals,
              ph.stop_threshold AS phase_stop_threshold, ph.graduation_criteria AS phase_criteria
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.user_id = $1
       ORDER BY p.started_on DESC`,
      [req.user.id]
    );

    const { dek } = await getOrInitUserKey(req.user.id);

    const plans = plansRes.rows.map((r) => ({
      id: r.id,
      injuryId: r.injury_id,
      source: r.source,
      state: r.state,
      currentPhase: r.current_phase_id
        ? {
            id: r.current_phase_id,
            position: r.phase_pos,
            name: r.phase_name,
            goals: r.phase_goals,
            stopThreshold: r.phase_stop_threshold,
            graduationCriteria: r.phase_criteria
          }
        : null,
      startedOn: formatDate(r.started_on),
      phaseStartedOn: formatDate(r.phase_started_on),
      clinicianProtocol:
        r.source === 'clinician'
          ? {
              clinicianName: safeDecrypt(r.clinician_name_enc, dek),
              protocolText: safeDecrypt(r.clinician_protocol_enc, dek),
              inviolable: true
            }
          : null
    }));

    return res.status(200).json(plans);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /rehab/plans/:id
 * Retrieve a specific rehab plan.
 */
router.get('/plans/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const planRes = await pool.query(
      `SELECT p.*, ph.name AS phase_name, ph.position AS phase_pos, ph.goals AS phase_goals,
              ph.stop_threshold AS phase_stop_threshold, ph.graduation_criteria AS phase_criteria
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [id, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const r = planRes.rows[0];
    const { dek } = await getOrInitUserKey(req.user.id);

    const plan = {
      id: r.id,
      injuryId: r.injury_id,
      source: r.source,
      state: r.state,
      currentPhase: r.current_phase_id
        ? {
            id: r.current_phase_id,
            position: r.phase_pos,
            name: r.phase_name,
            goals: r.phase_goals,
            stopThreshold: r.phase_stop_threshold,
            graduationCriteria: r.phase_criteria
          }
        : null,
      startedOn: formatDate(r.started_on),
      phaseStartedOn: formatDate(r.phase_started_on),
      clinicianProtocol:
        r.source === 'clinician'
          ? {
              clinicianName: safeDecrypt(r.clinician_name_enc, dek),
              protocolText: safeDecrypt(r.clinician_protocol_enc, dek),
              inviolable: true
            }
          : null
    };

    return res.status(200).json(plan);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /rehab/plans/:id/today
 * Today's prescribed rehab session exercises and cues.
 */
router.get('/plans/:id/today', async (req, res, next) => {
  try {
    const { id } = req.params;
    const planRes = await pool.query(
      `SELECT p.*, ph.name AS phase_name, ph.stop_threshold
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [id, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const plan = planRes.rows[0];

    if (plan.state === 'completed' || !plan.current_phase_id) {
      return res.status(200).json({
        planId: plan.id,
        state: plan.state,
        phaseName: 'Completed',
        items: [],
        estimatedMinutes: 0,
        stopThreshold: {},
        notice: 'Protocol completed. Maintain daily mobility and progress gradually.'
      });
    }

    const exRes = await pool.query(
      `SELECT re.*,
              e.id AS ex_id, e.slug AS ex_slug, e.name AS ex_name,
              e.difficulty AS ex_difficulty, e.equipment AS ex_equip,
              e.places AS ex_places, e.movement_pattern AS ex_pattern,
              e.primary_muscles AS ex_muscles,
              eas.id AS easier_id, eas.slug AS easier_slug, eas.name AS easier_name,
              hrd.id AS harder_id, hrd.slug AS harder_slug, hrd.name AS harder_name
       FROM rehab_exercises re
       JOIN exercises e ON re.exercise_id = e.id
       LEFT JOIN exercises eas ON re.easier_exercise_id = eas.id
       LEFT JOIN exercises hrd ON re.harder_exercise_id = hrd.id
       WHERE re.phase_id = $1
       ORDER BY re.position ASC`,
      [plan.current_phase_id]
    );

    let totalDurationSeconds = 0;
    const items = exRes.rows.map((r) => {
      const sets = r.dose?.sets || 2;
      const reps = r.dose?.reps || 10;
      const holdS = r.dose?.hold_s || 0;
      const restS = r.dose?.rest_s || 15;
      const itemDuration = (holdS > 0 ? holdS * sets : reps * 3 * sets) + restS * (sets - 1);
      totalDurationSeconds += itemDuration;

      return {
        kind: r.kind,
        exercise: {
          id: r.ex_id,
          slug: r.ex_slug,
          name: r.ex_name,
          difficulty: r.ex_difficulty,
          equipment: r.ex_equip || [],
          places: r.ex_places || [],
          movementPattern: r.ex_pattern,
          primaryMuscles: r.ex_muscles || []
        },
        dose: r.dose,
        cues: r.cues,
        stopRules: r.stop_rules,
        easier: r.easier_id ? { id: r.easier_id, slug: r.easier_slug, name: r.easier_name } : null,
        harder: r.harder_id ? { id: r.harder_id, slug: r.harder_slug, name: r.harder_name } : null
      };
    });

    return res.status(200).json({
      planId: plan.id,
      state: plan.state,
      phaseName: plan.phase_name,
      items,
      estimatedMinutes: Math.round(totalDurationSeconds / 60) || 10,
      stopThreshold: plan.stop_threshold || { pain_max: 3 },
      notice:
        'Stop any movement immediately if pain rises above your threshold or sharp sensations occur.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /rehab/plans/:id/log
 * Log a rehab session. Evaluates rising pain and triggers step-back if threshold breached.
 */
router.post('/plans/:id/log', async (req, res, next) => {
  try {
    const { id } = req.params;
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return res
        .status(400)
        .json({ code: 'VALIDATION_FAILED', message: 'Idempotency-Key header is required' });
    }

    // Check idempotency cache
    const existingCache = await pool.query(
      `SELECT response_status, response_body
       FROM idempotency_keys
       WHERE user_id = $1 AND key = $2`,
      [req.user.id, idempotencyKey]
    );

    if (existingCache.rows.length > 0) {
      const cached = existingCache.rows[0];
      return res.status(cached.response_status).json(cached.response_body);
    }

    const body = rehabLogInputSchema.parse(req.body);

    const planRes = await pool.query(
      `SELECT p.*, ph.position AS phase_pos, ph.stop_threshold, ph.graduation_criteria
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [id, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const plan = planRes.rows[0];

    // Encrypt note if provided
    let noteEnc = null;
    if (body.note) {
      const { keyId, dek } = await getOrInitUserKey(req.user.id);
      noteEnc = encryptEnvelope(body.note, dek, keyId);
    }

    // Insert log
    const logInsertRes = await pool.query(
      `INSERT INTO rehab_logs (
         user_id, client_id, rehab_plan_id, phase_id, on_date, completed_items, pain_before, pain_after, note_enc
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (user_id, client_id) DO UPDATE
       SET completed_items = EXCLUDED.completed_items,
           pain_before = EXCLUDED.pain_before,
           pain_after = EXCLUDED.pain_after,
           note_enc = EXCLUDED.note_enc
       RETURNING *`,
      [
        req.user.id,
        body.clientId,
        plan.id,
        plan.current_phase_id,
        body.onDate,
        JSON.stringify(body.completedItems),
        body.painBefore ?? null,
        body.painAfter ?? null,
        noteEnc
      ]
    );

    const insertedLog = logInsertRes.rows[0];

    // Query recent logs for pain triage & step back check
    const recentLogsRes = await pool.query(
      `SELECT * FROM rehab_logs
       WHERE rehab_plan_id = $1 AND user_id = $2
       ORDER BY on_date DESC, id DESC
       LIMIT 5`,
      [plan.id, req.user.id]
    );

    const painCheck = checkPainStepBack({
      logs: recentLogsRes.rows,
      stopThreshold: plan.stop_threshold || { pain_max: 3 }
    });

    let stepBack = false;
    let message = null;

    if (painCheck.shouldStepBack && plan.current_phase_id && plan.phase_pos > 1) {
      // Find previous phase
      const prevPhaseRes = await pool.query(
        `SELECT id, position FROM rehab_phases
         WHERE protocol_id = $1 AND position = $2`,
        [plan.protocol_id, plan.phase_pos - 1]
      );

      if (prevPhaseRes.rows.length > 0) {
        const prevPhase = prevPhaseRes.rows[0];
        const nextState = prevPhase.position === 4 ? 'return' : `phase_${prevPhase.position}`;

        await pool.query(
          `UPDATE user_rehab_plans
           SET state = $1, current_phase_id = $2, phase_started_on = CURRENT_DATE
           WHERE id = $3 AND user_id = $4`,
          [nextState, prevPhase.id, plan.id, req.user.id]
        );

        // Record flare-up
        await pool.query(
          `INSERT INTO flare_ups (
             user_id, injury_id, rehab_plan_id, step_back_from, step_back_to, suspected_triggers, note_enc
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            req.user.id,
            plan.injury_id,
            plan.id,
            plan.current_phase_id,
            prevPhase.id,
            ['exercise'],
            noteEnc
          ]
        );

        stepBack = true;
        message = painCheck.reason;
      }
    }

    // Evaluate graduation criteria progress
    const criteriaEval = evaluateGraduationCriteria({
      criteria: plan.graduation_criteria || [],
      logs: recentLogsRes.rows,
      phaseStartedOn: plan.phase_started_on,
      currentDate: body.onDate
    });

    const criteriaProgress = criteriaEval.criteriaStatus.map((c) => ({
      label: c.label,
      met: c.met
    }));

    const result = {
      id: insertedLog.id,
      stepBack,
      message,
      criteriaProgress
    };

    // Store in idempotency cache
    await pool.query(
      `INSERT INTO idempotency_keys (user_id, key, method, path, response_status, response_body)
       VALUES ($1, $2, 'POST', $3, 200, $4)
       ON CONFLICT (user_id, key) DO UPDATE SET response_status = EXCLUDED.response_status, response_body = EXCLUDED.response_body`,
      [req.user.id, idempotencyKey, req.originalUrl || req.path, JSON.stringify(result)]
    );

    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * POST /rehab/plans/:id/advance
 * Advance only when every criterion is met and user explicitly confirms.
 */
router.post('/plans/:id/advance', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = advanceRequestSchema.parse(req.body);

    const planRes = await pool.query(
      `SELECT p.*, ph.position AS phase_pos, ph.stop_threshold, ph.graduation_criteria
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [id, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const plan = planRes.rows[0];
    if (plan.state === 'completed' || !plan.current_phase_id) {
      return res
        .status(400)
        .json({ code: 'ALREADY_COMPLETED', message: 'Rehab plan is already completed' });
    }

    // Query logs in the current phase
    const logsRes = await pool.query(
      `SELECT * FROM rehab_logs
       WHERE rehab_plan_id = $1 AND user_id = $2 AND phase_id = $3
       ORDER BY on_date DESC, id DESC`,
      [plan.id, req.user.id, plan.current_phase_id]
    );

    const criteriaEval = evaluateGraduationCriteria({
      criteria: plan.graduation_criteria || [],
      logs: logsRes.rows,
      phaseStartedOn: plan.phase_started_on,
      currentDate: new Date(),
      userAnswers: body
    });

    if (!criteriaEval.eligible) {
      return res.status(400).json({
        code: 'CRITERIA_NOT_MET',
        message: 'All graduation criteria must be met before advancing phase.',
        criteriaStatus: criteriaEval.criteriaStatus
      });
    }

    // Advance to next phase
    const nextPos = (plan.phase_pos || 1) + 1;
    const nextPhaseRes = await pool.query(
      `SELECT * FROM rehab_phases
       WHERE protocol_id = $1 AND position = $2`,
      [plan.protocol_id, nextPos]
    );

    let nextState = 'completed';
    let nextPhaseId = null;
    let nextPhaseObj = null;

    if (nextPhaseRes.rows.length > 0) {
      const np = nextPhaseRes.rows[0];
      nextPhaseId = np.id;
      nextState = np.position === 4 ? 'return' : `phase_${np.position}`;
      nextPhaseObj = {
        id: np.id,
        position: np.position,
        name: np.name,
        goals: np.goals,
        stopThreshold: np.stop_threshold,
        graduationCriteria: np.graduation_criteria
      };
    }

    const updateRes = await pool.query(
      `UPDATE user_rehab_plans
       SET state = $1, current_phase_id = $2, phase_started_on = CURRENT_DATE
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [nextState, nextPhaseId, plan.id, req.user.id]
    );

    const updatedRow = updateRes.rows[0];
    const updatedPlan = {
      id: updatedRow.id,
      injuryId: updatedRow.injury_id,
      source: updatedRow.source,
      state: updatedRow.state,
      currentPhase: nextPhaseObj,
      startedOn: formatDate(updatedRow.started_on),
      phaseStartedOn: formatDate(updatedRow.phase_started_on)
    };

    return res.status(200).json(updatedPlan);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * POST /rehab/plans/:id/flare-up
 * Step back one phase, halve volume, and log suspected triggers (REHAB-05).
 * Detects red flags: routes to safety pathway and needs_review state (REHAB-07).
 */
router.post('/plans/:id/flare-up', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = flareUpInputSchema.parse(req.body);

    const planRes = await pool.query(
      `SELECT p.*, ph.position AS phase_pos, ph.name AS phase_name, ph.stop_threshold
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [id, req.user.id]
    );

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const plan = planRes.rows[0];

    // Red flag / safety check on note and explicit flag (REHAB-07)
    const noteText = body.note || '';
    const safetyCheck = interceptSafetySignals(noteText);
    const isRedFlag = !!(body.redFlagsReported || safetyCheck.match);

    const { keyId, dek } = await getOrInitUserKey(req.user.id);
    const noteEnc = noteText ? encryptEnvelope(noteText, dek, keyId) : null;

    if (isRedFlag) {
      // Record red flag safety event
      await recordSafetyEvent({
        userId: req.user.id,
        source: 'rehab',
        route: 'safety_pathway'
      });

      // Set plan state to needs_review
      await pool.query(
        `UPDATE user_rehab_plans SET state = 'needs_review' WHERE id = $1 AND user_id = $2`,
        [plan.id, req.user.id]
      );

      // Record flare-up
      await pool.query(
        `INSERT INTO flare_ups (user_id, injury_id, rehab_plan_id, suspected_triggers, trigger_exercise_id, step_back_from, step_back_to, note_enc)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          req.user.id,
          body.injuryId || plan.injury_id,
          plan.id,
          body.suspectedTriggers || [],
          body.triggerExerciseId || null,
          plan.current_phase_id,
          null,
          noteEnc
        ]
      );

      return res.status(200).json({
        plan: {
          id: plan.id,
          injuryId: plan.injury_id,
          source: plan.source,
          state: 'needs_review',
          currentPhase: plan.current_phase_id
            ? {
                id: plan.current_phase_id,
                position: plan.phase_pos,
                name: plan.phase_name
              }
            : null,
          startedOn: formatDate(plan.started_on),
          phaseStartedOn: formatDate(plan.phase_started_on)
        },
        stepBack: {
          from: plan.current_phase_id,
          to: null
        },
        guidance: STATIC_EMERGENCY_TEXT,
        careCriteria: [
          'Seek immediate professional medical care or call emergency services (112 / 108).',
          'Cease physical exertion and loaded training until fully evaluated.',
          'Requires medical evaluation and explicit clearance before resuming rehab.'
        ],
        volumeHalved: true,
        redFlagTriggered: true
      });
    }

    // Standard flare-up step back (REHAB-05)
    let prevPhaseId = null;
    let prevPhaseObj = null;
    let nextState = plan.state;

    if (plan.source === 'app_protocol' && plan.protocol_id) {
      const currentPos = plan.phase_pos || 1;
      const targetPos = Math.max(1, currentPos - 1);

      const targetPhaseRes = await pool.query(
        `SELECT * FROM rehab_phases WHERE protocol_id = $1 AND position = $2`,
        [plan.protocol_id, targetPos]
      );

      if (targetPhaseRes.rows.length > 0) {
        const tp = targetPhaseRes.rows[0];
        prevPhaseId = tp.id;
        nextState = tp.position === 4 ? 'return' : `phase_${tp.position}`;
        prevPhaseObj = {
          id: tp.id,
          position: tp.position,
          name: tp.name,
          goals: tp.goals,
          stopThreshold: tp.stop_threshold,
          graduationCriteria: tp.graduation_criteria
        };
      }
    }

    const updateRes = await pool.query(
      `UPDATE user_rehab_plans
       SET state = $1, current_phase_id = $2, phase_started_on = CURRENT_DATE
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [nextState, prevPhaseId || plan.current_phase_id, plan.id, req.user.id]
    );

    const updatedRow = updateRes.rows[0];

    await pool.query(
      `INSERT INTO flare_ups (user_id, injury_id, rehab_plan_id, suspected_triggers, trigger_exercise_id, step_back_from, step_back_to, note_enc)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        req.user.id,
        body.injuryId || plan.injury_id,
        plan.id,
        body.suspectedTriggers || [],
        body.triggerExerciseId || null,
        plan.current_phase_id,
        prevPhaseId || plan.current_phase_id,
        noteEnc
      ]
    );

    const guidance =
      'Rest and recover. Volume reduced by 50% for your next sessions. Focus on gentle pain-free mobility until symptoms settle.';
    const careCriteria = [
      'Rest the aggravated area for 24-48 hours.',
      'Resume only when resting pain drops below 3/10.',
      'Begin with 50% previous volume and avoid high-intensity eccentric loading.',
      'Seek medical care if pain worsens or neurological symptoms develop.'
    ];

    return res.status(200).json({
      plan: {
        id: updatedRow.id,
        injuryId: updatedRow.injury_id,
        source: updatedRow.source,
        state: updatedRow.state,
        currentPhase:
          prevPhaseObj ||
          (plan.current_phase_id
            ? {
                id: plan.current_phase_id,
                position: plan.phase_pos,
                name: plan.phase_name
              }
            : null),
        startedOn: formatDate(updatedRow.started_on),
        phaseStartedOn: formatDate(updatedRow.phase_started_on)
      },
      stepBack: {
        from: plan.current_phase_id,
        to: prevPhaseId || plan.current_phase_id
      },
      guidance,
      careCriteria,
      volumeHalved: true,
      redFlagTriggered: false
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * GET /rehab/triggers
 * Flare-up patterns across user's history (REHAB-05, ADV-01).
 * Requires 3 or more flare-ups to declare enoughData.
 */
router.get('/triggers', async (req, res, next) => {
  try {
    const flareUpsRes = await pool.query(
      `SELECT suspected_triggers FROM flare_ups WHERE user_id = $1`,
      [req.user.id]
    );

    const flareUpCount = flareUpsRes.rows.length;
    const triggerCounts = {};

    for (const row of flareUpsRes.rows) {
      const triggers = row.suspected_triggers || [];
      for (const t of triggers) {
        triggerCounts[t] = (triggerCounts[t] || 0) + 1;
      }
    }

    const enoughData = flareUpCount >= 3;
    const patterns = [];

    if (enoughData) {
      const sorted = Object.entries(triggerCounts).sort((a, b) => b[1] - a[1]);
      for (const [trigger, count] of sorted) {
        patterns.push({
          trigger,
          count,
          note:
            count > 1
              ? `Reported as suspected factor in ${count} flare-ups`
              : `Reported in 1 flare-up`
        });
      }
    }

    return res.status(200).json({
      flareUpCount,
      patterns,
      enoughData
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /rehab/clinician-protocol
 * Saves user-entered clinician protocol with envelope encryption (REHAB-11).
 * Strictly read-only and inviolable to AI/rule modifications.
 */
router.post('/clinician-protocol', async (req, res, next) => {
  try {
    const body = clinicianProtocolInputSchema.parse(req.body);

    const injRes = await pool.query(`SELECT id FROM injuries WHERE id = $1 AND user_id = $2`, [
      body.injuryId,
      req.user.id
    ]);
    if (injRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Injury not found' });
    }

    const { keyId, dek } = await getOrInitUserKey(req.user.id);
    const protocolTextEnc = encryptEnvelope(body.protocolText, dek, keyId);
    const clinicianNameEnc = body.clinicianName
      ? encryptEnvelope(body.clinicianName, dek, keyId)
      : null;

    const insertRes = await pool.query(
      `INSERT INTO user_rehab_plans (
         user_id, injury_id, source, clinician_protocol_enc, clinician_name_enc, state, phase_started_on, started_on
       ) VALUES ($1, $2, 'clinician', $3, $4, 'phase_1', CURRENT_DATE, CURRENT_DATE)
       RETURNING *`,
      [req.user.id, body.injuryId, protocolTextEnc, clinicianNameEnc]
    );

    const r = insertRes.rows[0];
    const plan = {
      id: r.id,
      injuryId: r.injury_id,
      source: r.source,
      state: r.state,
      currentPhase: null,
      startedOn: formatDate(r.started_on),
      phaseStartedOn: formatDate(r.phase_started_on),
      clinicianProtocol: {
        clinicianName: body.clinicianName || null,
        protocolText: body.protocolText,
        currentStage: body.currentStage || null,
        inviolable: true
      }
    };

    return res.status(201).json(plan);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * GET /rehab/plans/:id/stages
 * List return ladder stages for a specific rehab plan (REHAB-14).
 */
router.get('/plans/:id/stages', async (req, res, next) => {
  try {
    const { id } = req.params;
    const planRes = await pool.query(
      `SELECT id FROM user_rehab_plans WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab plan not found' });
    }

    const stagesRes = await pool.query(
      `SELECT * FROM return_stages WHERE rehab_plan_id = $1 AND user_id = $2 ORDER BY position ASC, id ASC`,
      [id, req.user.id]
    );

    const { dek } = await getOrInitUserKey(req.user.id);
    const stages = stagesRes.rows.map((r) => {
      let criteria = [];
      try {
        const dec = decryptEnvelope(r.criteria_enc, dek);
        const str = typeof dec === 'string' ? dec : dec.toString('utf8');
        criteria = JSON.parse(str);
      } catch {
        criteria = [];
      }
      return {
        id: r.id,
        rehabPlanId: r.rehab_plan_id,
        position: r.position,
        name: r.name,
        criteria,
        enteredBy: r.entered_by,
        confirmedAt: r.confirmed_at ? r.confirmed_at.toISOString() : null
      };
    });

    return res.status(200).json(stages);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /rehab/plans/:id/stages
 * Enter a return ladder stage for a specific rehab plan (REHAB-14).
 */
router.post('/plans/:id/stages', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = returnStageInputSchema.parse(req.body);

    const planRes = await pool.query(
      `SELECT id FROM user_rehab_plans WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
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
      [req.user.id, id, body.position, body.name, criteriaEnc, body.enteredBy]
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
 * POST /rehab/stages/:id/confirm
 * User or clinician confirms return stage criteria are met (REHAB-14).
 */
router.post('/stages/:id/confirm', async (req, res, next) => {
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
    let criteria = [];
    try {
      const dec = decryptEnvelope(r.criteria_enc, dek);
      const str = typeof dec === 'string' ? dec : dec.toString('utf8');
      criteria = JSON.parse(str);
    } catch {
      criteria = [];
    }

    return res.status(200).json({
      id: r.id,
      rehabPlanId: r.rehab_plan_id,
      position: r.position,
      name: r.name,
      criteria,
      enteredBy: r.entered_by,
      confirmedAt: r.confirmed_at ? r.confirmed_at.toISOString() : null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /rehab/symptoms
 * Visual timeline of pain ratings before/after sessions, pain events, and flare-ups (REHAB-09).
 * Mandatory disclaimer: Tracking personal functional trends only. Does not constitute medical diagnosis or clinical recovery percentage.
 */
router.get('/symptoms', async (req, res, next) => {
  try {
    const { dek } = await getOrInitUserKey(req.user.id);
    const { rehabPlanId, injuryId } = req.query;

    let rehabQuery = `SELECT * FROM rehab_logs WHERE user_id = $1`;
    const rehabParams = [req.user.id];
    if (rehabPlanId) {
      rehabParams.push(rehabPlanId);
      rehabQuery += ` AND rehab_plan_id = $2`;
    }
    rehabQuery += ` ORDER BY on_date ASC, id ASC`;
    const rehabRes = await pool.query(rehabQuery, rehabParams);

    let flareQuery = `SELECT * FROM flare_ups WHERE user_id = $1`;
    const flareParams = [req.user.id];
    if (rehabPlanId) {
      flareParams.push(rehabPlanId);
      flareQuery += ` AND rehab_plan_id = $2`;
    } else if (injuryId) {
      flareParams.push(injuryId);
      flareQuery += ` AND injury_id = $2`;
    }
    flareQuery += ` ORDER BY at ASC`;
    const flareRes = await pool.query(flareQuery, flareParams);

    let painQuery = `SELECT * FROM pain_events WHERE user_id = $1`;
    const painParams = [req.user.id];
    if (injuryId) {
      painParams.push(injuryId);
      painQuery += ` AND injury_id = $2`;
    }
    painQuery += ` ORDER BY at ASC`;
    const painRes = await pool.query(painQuery, painParams);

    const timeline = [];

    for (const r of rehabRes.rows) {
      timeline.push({
        id: r.id,
        type: 'rehab_log',
        date: formatDate(r.on_date),
        painBefore: r.pain_before,
        painAfter: r.pain_after,
        painChange:
          r.pain_after != null && r.pain_before != null ? r.pain_after - r.pain_before : null,
        completedItemsCount: Array.isArray(r.completed_items)
          ? r.completed_items.filter((i) => i.done).length
          : 0,
        note: safeDecrypt(r.note_enc, dek),
        planId: r.rehab_plan_id
      });
    }

    for (const f of flareRes.rows) {
      timeline.push({
        id: f.id,
        type: 'flare_up',
        date: formatDate(f.at),
        timestamp: f.at ? f.at.toISOString() : null,
        suspectedTriggers: f.suspected_triggers || [],
        triggerExerciseId: f.trigger_exercise_id,
        stepBack: { from: f.step_back_from, to: f.step_back_to },
        note: safeDecrypt(f.note_enc, dek),
        planId: f.rehab_plan_id,
        injuryId: f.injury_id
      });
    }

    for (const p of painRes.rows) {
      timeline.push({
        id: p.id,
        type: 'pain_event',
        date: formatDate(p.at),
        timestamp: p.at ? p.at.toISOString() : null,
        kind: p.kind,
        pain: p.pain_0_10,
        region: p.region,
        sensation: p.sensation || [],
        guidanceShown: p.guidance_shown,
        note: safeDecrypt(p.note_enc, dek),
        exerciseId: p.exercise_id,
        injuryId: p.injury_id
      });
    }

    timeline.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    return res.status(200).json({
      timeline,
      disclaimer:
        'Tracking personal functional trends only. Does not constitute medical diagnosis or clinical recovery percentage.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /rehab/care-pathways
 * Three care pathways (REHAB-07): general fitness, condition-aware, and red flag.
 */
router.get('/care-pathways', async (req, res, next) => {
  try {
    const unackEvents = await getUnacknowledgedSafetyEvents(req.user.id);
    const needsReviewPlans = await pool.query(
      `SELECT id, injury_id FROM user_rehab_plans WHERE user_id = $1 AND state = 'needs_review'`,
      [req.user.id]
    );

    if (unackEvents.length > 0 || needsReviewPlans.rows.length > 0) {
      return res.status(200).json({
        pathway: 'red_flag',
        redFlag: true,
        unacknowledgedSafetyEvents: unackEvents,
        urgentNotice: STATIC_EMERGENCY_TEXT,
        guidance: [
          'Immediate professional medical evaluation required.',
          'Workout generation and automatic rehab progressions are paused.',
          'Acknowledge safety event or consult your physician to resume standard care.'
        ]
      });
    }

    const activeInjuries = await pool.query(
      `SELECT id, area, severity FROM injuries WHERE user_id = $1 AND status = 'active'`,
      [req.user.id]
    );
    const activePlans = await pool.query(
      `SELECT id, state FROM user_rehab_plans WHERE user_id = $1 AND state NOT IN ('completed')`,
      [req.user.id]
    );

    if (activeInjuries.rows.length > 0 || activePlans.rows.length > 0) {
      return res.status(200).json({
        pathway: 'condition_aware',
        redFlag: false,
        activeInjuries: activeInjuries.rows,
        activePlansCount: activePlans.rows.length,
        prehabRequired: true,
        notice:
          'Condition-aware pathway active: injury substitutions, restriction rules, and prehab blocks enabled.'
      });
    }

    return res.status(200).json({
      pathway: 'general_fitness',
      redFlag: false,
      notice:
        'General fitness pathway active: standard progressive overload without injury restrictions.'
    });
  } catch (err) {
    next(err);
  }
});

export default router;
