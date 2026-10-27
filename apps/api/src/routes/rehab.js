import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { encryptEnvelope, decryptEnvelope } from '../crypto/envelope.js';
import { evaluateGraduationCriteria, checkPainStepBack } from '@fitness-hub/rules';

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
const rehabPlanInputSchema = z.object({
  injuryId: z.string().uuid(),
  protocolId: z.string().uuid().optional(),
  clinicianProtocol: z.object({
    clinicianName: z.string().max(120).optional(),
    protocolText: z.string().max(8000),
    currentStage: z.string().max(200).optional(),
  }).optional(),
}).refine(data => (data.protocolId && !data.clinicianProtocol) || (!data.protocolId && data.clinicianProtocol), {
  message: 'Provide protocolId for an app protocol, or clinicianProtocol for a user-entered clinician protocol. Exactly one.',
});

const rehabLogInputSchema = z.object({
  clientId: z.string().uuid(),
  onDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completedItems: z.array(z.object({
    exerciseId: z.string().uuid(),
    done: z.boolean(),
    note: z.string().max(300).optional(),
  })),
  painBefore: z.number().int().min(0).max(10).optional().nullable(),
  painAfter: z.number().int().min(0).max(10).optional().nullable(),
  note: z.string().max(500).optional(),
});

const advanceRequestSchema = z.object({
  userConfirms: z.literal(true),
  note: z.string().max(500).optional(),
  romReport: z.boolean().optional(),
  strengthReport: z.boolean().optional(),
  rom_self_report: z.boolean().optional(),
  strength_test_self_report: z.boolean().optional(),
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
    `;
    const params = [];
    if (area) {
      params.push(area);
      query += ` AND p.area = $1`;
    }
    query += ` ORDER BY p.title ASC`;

    const result = await pool.query(query, params);
    const programs = result.rows.map(row => ({
      id: row.id,
      slug: row.slug,
      area: row.area,
      title: row.title,
      audience: row.audience,
      reviewer: row.rev_id ? {
        id: row.rev_id,
        name: row.rev_name,
        credential: row.rev_credential,
        registrationNumber: row.rev_reg,
        specialty: (row.rev_scope || []).join(', '),
      } : null,
      reviewedOn: formatDate(row.reviewed_on),
      phaseCount: parseInt(row.phase_count, 10) || 0,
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
       WHERE p.id = $1 AND p.status = 'published'`,
      [id]
    );

    if (protoRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Rehab program not found or not published' });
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

      const items = exRes.rows.map(r => ({
        kind: r.kind,
        exercise: {
          id: r.ex_id,
          slug: r.ex_slug,
          name: r.ex_name,
          difficulty: r.ex_difficulty,
          equipment: r.ex_equip || [],
          places: r.ex_places || [],
          movementPattern: r.ex_pattern,
          primaryMuscles: r.ex_muscles || [],
        },
        dose: r.dose,
        cues: r.cues,
        stopRules: r.stop_rules,
        easier: r.easier_id ? { id: r.easier_id, slug: r.easier_slug, name: r.easier_name } : null,
        harder: r.harder_id ? { id: r.harder_id, slug: r.harder_slug, name: r.harder_name } : null,
      }));

      phases.push({
        id: ph.id,
        position: ph.position,
        name: ph.name,
        goals: ph.goals,
        frequency: ph.frequency,
        stopThreshold: ph.stop_threshold,
        graduationCriteria: ph.graduation_criteria,
        items,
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
      reviewer: proto.rev_id ? {
        id: proto.rev_id,
        name: proto.rev_name,
        credential: proto.rev_credential,
        registrationNumber: proto.rev_reg,
        specialty: (proto.rev_scope || []).join(', '),
      } : null,
      reviewedOn: formatDate(proto.reviewed_on),
      phaseCount: phases.length,
      phases,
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
      const phRes = await pool.query(`SELECT * FROM rehab_phases WHERE id = $1`, [row.current_phase_id]);
      if (phRes.rows.length > 0) {
        const ph = phRes.rows[0];
        currentPhase = {
          id: ph.id,
          position: ph.position,
          name: ph.name,
          goals: ph.goals,
          stopThreshold: ph.stop_threshold,
          graduationCriteria: ph.graduation_criteria,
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
    };

    return res.status(201).json(plan);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.errors });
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

    const plans = plansRes.rows.map(r => ({
      id: r.id,
      injuryId: r.injury_id,
      source: r.source,
      state: r.state,
      currentPhase: r.current_phase_id ? {
        id: r.current_phase_id,
        position: r.phase_pos,
        name: r.phase_name,
        goals: r.phase_goals,
        stopThreshold: r.phase_stop_threshold,
        graduationCriteria: r.phase_criteria,
      } : null,
      startedOn: formatDate(r.started_on),
      phaseStartedOn: formatDate(r.phase_started_on),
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
    const plan = {
      id: r.id,
      injuryId: r.injury_id,
      source: r.source,
      state: r.state,
      currentPhase: r.current_phase_id ? {
        id: r.current_phase_id,
        position: r.phase_pos,
        name: r.phase_name,
        goals: r.phase_goals,
        stopThreshold: r.phase_stop_threshold,
        graduationCriteria: r.phase_criteria,
      } : null,
      startedOn: formatDate(r.started_on),
      phaseStartedOn: formatDate(r.phase_started_on),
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
        notice: 'Protocol completed. Maintain daily mobility and progress gradually.',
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
    const items = exRes.rows.map(r => {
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
          primaryMuscles: r.ex_muscles || [],
        },
        dose: r.dose,
        cues: r.cues,
        stopRules: r.stop_rules,
        easier: r.easier_id ? { id: r.easier_id, slug: r.easier_slug, name: r.easier_name } : null,
        harder: r.harder_id ? { id: r.harder_id, slug: r.harder_slug, name: r.harder_name } : null,
      };
    });

    return res.status(200).json({
      planId: plan.id,
      state: plan.state,
      phaseName: plan.phase_name,
      items,
      estimatedMinutes: Math.round(totalDurationSeconds / 60) || 10,
      stopThreshold: plan.stop_threshold || { pain_max: 3 },
      notice: 'Stop any movement immediately if pain rises above your threshold or sharp sensations occur.',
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
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'Idempotency-Key header is required' });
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
        noteEnc,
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
      stopThreshold: plan.stop_threshold || { pain_max: 3 },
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
            noteEnc,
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
      currentDate: body.onDate,
    });

    const criteriaProgress = criteriaEval.criteriaStatus.map(c => ({
      label: c.label,
      met: c.met,
    }));

    const result = {
      id: insertedLog.id,
      stepBack,
      message,
      criteriaProgress,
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
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.errors });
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
      return res.status(400).json({ code: 'ALREADY_COMPLETED', message: 'Rehab plan is already completed' });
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
      userAnswers: body,
    });

    if (!criteriaEval.eligible) {
      return res.status(400).json({
        code: 'CRITERIA_NOT_MET',
        message: 'All graduation criteria must be met before advancing phase.',
        criteriaStatus: criteriaEval.criteriaStatus,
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
        graduationCriteria: np.graduation_criteria,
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
      phaseStartedOn: formatDate(updatedRow.phase_started_on),
    };

    return res.status(200).json(updatedPlan);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.errors });
    }
    next(err);
  }
});

export default router;
