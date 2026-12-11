import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { generateTimeBoxPlan } from '@fitness-hub/rules';

const router = Router();

router.use(requireAuth);

const stepSchema = z.number().int().min(1).max(5);

const completeSchema = z.object({
  ageConfirmed: z.boolean().refine((val) => val === true, {
    message: 'You must confirm you are 18 years of age or older (PLAT-03)'
  }),
  consents: z.record(z.boolean()).optional().default({}),
  goal: z.string().max(80).optional().default('general_fitness'),
  experience: z.enum(['beginner', 'intermediate', 'advanced']).optional().default('intermediate'),
  equipment: z.array(z.string().max(40)).max(30).optional().default([]),
  maxSessionsPerWeek: z.number().int().min(1).max(14).optional().default(3),
  minutes: z.number().int().min(10).max(120).optional().default(45),
  injury: z
    .object({
      area: z.string().max(40).optional(),
      severity: z.number().int().min(0).max(10).optional().default(3),
      side: z.enum(['left', 'right', 'both', 'na']).optional().default('na'),
      clinicianConfirmed: z.boolean().optional().default(false),
      redFlags: z.boolean().optional().default(false),
      redFlagsAcknowledged: z.boolean().optional().default(false)
    })
    .optional()
});

/**
 * GET /api/v1/me/onboarding
 * Fetch current onboarding status and persisted wizard step data.
 */
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT current_step, step_data, completed_at
       FROM user_onboarding
       WHERE user_id = $1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        currentStep: 1,
        stepData: {},
        completed: false
      });
    }

    const row = rows[0];
    return res.status(200).json({
      currentStep: row.current_step,
      stepData: row.step_data || {},
      completed: Boolean(row.completed_at),
      completedAt: row.completed_at ? row.completed_at.toISOString() : null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/v1/me/onboarding/:step
 * Persist partial data for a specific onboarding step.
 */
router.put('/:step', async (req, res, next) => {
  try {
    const stepNum = parseInt(req.params.step, 10);
    stepSchema.parse(stepNum);

    const stepPayload = req.body || {};
    const stepDataUpdate = { [String(stepNum)]: stepPayload };

    const { rows } = await pool.query(
      `INSERT INTO user_onboarding (user_id, current_step, step_data, updated_at)
       VALUES ($1, $2, $3::jsonb, now())
       ON CONFLICT (user_id) DO UPDATE
       SET current_step = GREATEST(user_onboarding.current_step, EXCLUDED.current_step),
           step_data = user_onboarding.step_data || $3::jsonb,
           updated_at = now()
       RETURNING current_step, step_data, completed_at`,
      [req.user.id, stepNum, JSON.stringify(stepDataUpdate)]
    );

    const row = rows[0];
    return res.status(200).json({
      currentStep: row.current_step,
      stepData: row.step_data,
      completed: Boolean(row.completed_at)
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid onboarding step',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * POST /api/v1/me/onboarding/complete
 * Completes intake, stores profile, consents, optional injury, and generates initial plan draft.
 */
router.post('/complete', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const body = completeSchema.parse(req.body);

    // Red flag safety check
    if (body.injury?.redFlags && !body.injury?.redFlagsAcknowledged) {
      return res.status(422).json({
        code: 'RED_FLAG_STOP',
        message:
          'Red flag symptoms require immediate medical attention. Plan generation paused until acknowledged.',
        guidance:
          'Sudden severe pain, neurological symptoms, or recent acute trauma require direct physician assessment.'
      });
    }

    // Require explicit health_data consent before storing injury records (SECURITY S-60)
    if (body.injury?.area && body.consents?.health_data !== true) {
      return res.status(403).json({
        code: 'CONSENT_REQUIRED',
        message: 'Health data consent is required before recording an injury.'
      });
    }

    await client.query('BEGIN');

    // 1. Record individual consents in append-only consent ledger
    const consentKeys = Object.keys(body.consents || {});
    for (const type of consentKeys) {
      // Whitelist valid consent_type enum values
      const validTypes = ['health_data', 'photos', 'media_upload', 'reminders', 'analytics'];
      if (validTypes.includes(type)) {
        await client.query(
          `INSERT INTO consent_ledger (user_id, type, version, granted, at)
           VALUES ($1, $2, '1.0', $3, now())`,
          [req.user.id, type, Boolean(body.consents[type])]
        );
      }
    }

    // 2. Update user profile
    await client.query(
      `UPDATE users
       SET goal = $1,
           experience = $2,
           equipment = $3,
           max_sessions_per_week = $4
       WHERE id = $5`,
      [body.goal, body.experience, body.equipment, body.maxSessionsPerWeek, req.user.id]
    );

    // 3. Insert active injury if reported
    let createdInjury = null;
    if (body.injury && body.injury.area) {
      const injuryRes = await client.query(
        `INSERT INTO injuries (
           user_id, area, side, severity, clinician_confirmed, status, onset_on, last_reviewed_at
         ) VALUES (
           $1, $2, $3, $4, $5, 'active', CURRENT_DATE, now()
         ) RETURNING id, area, side, severity, clinician_confirmed, status`,
        [
          req.user.id,
          body.injury.area,
          body.injury.side || 'na',
          body.injury.severity ?? 3,
          Boolean(body.injury.clinicianConfirmed)
        ]
      );
      createdInjury = injuryRes.rows[0];
    }

    // 4. Fetch library exercises and rules to generate safe plan
    const { rows: libraryExercises } = await client.query(
      `SELECT e.id, e.slug, e.name, e.difficulty, e.equipment, e.places, e.movement_pattern, e.is_loaded,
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

    if (!libraryExercises || libraryExercises.length === 0) {
      await client.query('ROLLBACK');
      return res.status(503).json({
        code: 'FAIL_CLOSED',
        message: 'Exercise library is unavailable. Plan generation stopped to ensure safety.',
        notice:
          'Safety rules require published library exercises to construct a safe training plan. Please try again shortly or contact support.'
      });
    }

    const { rows: rules } = await client.query(
      `SELECT * FROM injury_rule WHERE status = 'published'`
    );

    const userInjuries = createdInjury ? [createdInjury] : [];

    const generated = generateTimeBoxPlan({
      minutes: body.minutes,
      place: 'gym',
      equipment: body.equipment,
      goal: body.goal,
      injuries: userInjuries,
      libraryExercises,
      rules,
      seed: crypto.randomBytes(4).readUInt32BE(0)
    });

    // 5. Save generated plan into workout_plans and plan_items
    const planName = `Starter ${body.minutes}m ${body.goal.replace(/_/g, ' ').toUpperCase()} Plan`;
    const planRes = await client.query(
      `INSERT INTO workout_plans (user_id, name, is_template, origin, profile_version, rule_version, content_version, created_at, updated_at)
       VALUES ($1, $2, false, 'time_box', 1, '1.0', '1.0', now(), now())
       RETURNING id, name, is_template, origin, created_at`,
      [req.user.id, planName]
    );
    const createdPlan = planRes.rows[0];

    const warmupItems = (generated.warmup?.exercises || []).map((w, idx) => ({
      planId: createdPlan.id,
      exerciseId: w.exercise.id,
      section: 'warmup',
      position: idx,
      prescription: { sets: 1, durationSeconds: w.durationSeconds || 60, restSeconds: 15 }
    }));

    const mainItems = (generated.main?.exercises || []).map((m, idx) => ({
      planId: createdPlan.id,
      exerciseId: m.exercise.id,
      section: 'main',
      position: idx,
      prescription: { sets: m.sets, reps: m.reps, restSeconds: m.restSeconds }
    }));

    const cooldownItems = (generated.cooldown?.exercises || []).map((c, idx) => ({
      planId: createdPlan.id,
      exerciseId: c.exercise.id,
      section: 'cooldown',
      position: idx,
      prescription: { sets: 1, durationSeconds: c.durationSeconds || 60, restSeconds: 0 }
    }));

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const allPlanItems = [...warmupItems, ...mainItems, ...cooldownItems];
    const validPlanItems = allPlanItems.filter((item) => UUID_REGEX.test(item.exerciseId));

    for (const item of validPlanItems) {
      await client.query(
        `INSERT INTO plan_items (user_id, plan_id, exercise_id, section, position, prescription)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          req.user.id,
          item.planId,
          item.exerciseId,
          item.section,
          item.position,
          JSON.stringify(item.prescription)
        ]
      );
    }

    // 6. Mark onboarding completed in user_onboarding
    await client.query(
      `INSERT INTO user_onboarding (user_id, current_step, completed_at, updated_at)
       VALUES ($1, 4, now(), now())
       ON CONFLICT (user_id) DO UPDATE
       SET current_step = 4,
           completed_at = now(),
           updated_at = now()`,
      [req.user.id]
    );

    await client.query('COMMIT');

    const sections = [
      { section: 'warmup', items: warmupItems },
      { section: 'main', items: mainItems },
      { section: 'cooldown', items: cooldownItems }
    ].filter((s) => s.items.length > 0);

    return res.status(200).json({
      success: true,
      completed: true,
      plan: {
        id: createdPlan.id,
        name: createdPlan.name,
        sections,
        hasTooFewSafeExercises: generated.hasTooFewSafeExercises || false,
        notice: generated.notice || null
      },
      injury: createdInjury
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: (err.issues || err.issues || err.errors || [])[0]?.message || 'Validation error',
        errors: err.issues || err.errors
      });
    }
    next(err);
  } finally {
    client.release();
  }
});

export default router;
