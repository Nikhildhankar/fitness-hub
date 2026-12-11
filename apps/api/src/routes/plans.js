import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { classify, generateTimeBoxPlan, generateWarmUp } from '@fitness-hub/rules';

const router = Router();

const prescriptionSchema = z.object({
  sets: z.number().int().min(1).max(20),
  reps: z.number().int().min(1).max(200).optional().nullable(),
  repsMax: z.number().int().min(1).max(200).optional().nullable(),
  durationSeconds: z.number().int().min(1).max(7200).optional().nullable(),
  holdSeconds: z.number().int().min(1).max(600).optional().nullable(),
  restSeconds: z.number().int().min(0).max(900).optional().nullable(),
  rpe: z.number().min(1).max(10).optional().nullable(),
  tempo: z.string().max(20).optional().nullable()
});

const planItemSchema = z
  .object({
    id: z.string().uuid().optional(),
    exerciseId: z.string().uuid().optional().nullable(),
    customExerciseId: z.string().uuid().optional().nullable(),
    position: z.number().int().min(0),
    prescription: prescriptionSchema,
    blockedReason: z.string().optional().nullable()
  })
  .refine((data) => (data.exerciseId != null) !== (data.customExerciseId != null), {
    message: 'Exactly one of exerciseId or customExerciseId must be provided'
  });

const planSectionSchema = z.object({
  section: z.enum(['warmup', 'main', 'cooldown', 'prehab']),
  items: z.array(planItemSchema).max(40)
});

const planInputSchema = z.object({
  clientId: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(120),
  isTemplate: z.boolean().default(false),
  sections: z.array(planSectionSchema).max(4)
});

const planPatchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  isTemplate: z.boolean().optional(),
  sections: z.array(planSectionSchema).max(4).optional()
});

const generateRequestSchema = z.object({
  minutes: z.number().int().min(5).max(120),
  place: z.enum(['home', 'gym', 'office', 'outdoor']).default('gym'),
  equipment: z.array(z.string().max(40)).max(30).optional().default([]),
  goal: z.enum(['strength', 'muscle', 'general', 'mobility', 'rehab_support']).default('general'),
  seed: z.number().int().optional()
});

/**
 * Fetch all active injuries and rules for user, returning them ready for classify().
 */
async function getUserInjuriesAndRules(userId) {
  const injuriesRes = await pool.query(
    `SELECT id, area, side, severity, status, clinician_confirmed, resolved_on
     FROM injuries
     WHERE user_id = $1 AND (status IN ('active', 'recovering') OR (status = 'resolved' AND resolved_on >= now() - interval '56 days'))`,
    [userId]
  );

  const rulesRes = await pool.query(`SELECT * FROM injury_rule WHERE status = 'published'`);

  return {
    injuries: injuriesRes.rows,
    rules: rulesRes.rows
  };
}

/**
 * Fetch detailed exercise model for classification check.
 */
async function getExerciseModels(exerciseIds) {
  if (exerciseIds.length === 0) return new Map();

  const { rows } = await pool.query(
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
    [exerciseIds]
  );

  const map = new Map();
  for (const row of rows) {
    map.set(row.id, row);
  }
  return map;
}

/**
 * Evaluate plan items against user injuries, flagging blocked items.
 */
async function evaluatePlanItems(userId, rawItems) {
  const exerciseIds = rawItems.map((i) => i.exercise_id || i.exerciseId).filter(Boolean);

  const [modelsMap, { injuries, rules }] = await Promise.all([
    getExerciseModels(exerciseIds),
    getUserInjuriesAndRules(userId)
  ]);

  let hasBlockedItems = false;
  const evaluatedItems = rawItems.map((item) => {
    const exId = item.exercise_id || item.exerciseId;
    let blockedReason = null;

    if (exId && modelsMap.has(exId)) {
      const model = modelsMap.get(exId);
      const cls = classify(model, injuries, rules);
      if (cls.action === 'block') {
        hasBlockedItems = true;
        blockedReason = cls.reasons.join('; ') || 'Blocked by active injury';
      }
    }

    return {
      id: item.id,
      exerciseId: exId || null,
      customExerciseId: item.custom_exercise_id || item.customExerciseId || null,
      section: item.section,
      position: item.position,
      prescription: item.prescription,
      blockedReason
    };
  });

  return { evaluatedItems, hasBlockedItems };
}

/**
 * Group flat plan items into structured sections.
 */
function groupSections(items) {
  const sectionMap = {
    warmup: [],
    main: [],
    cooldown: [],
    prehab: []
  };

  for (const item of items) {
    if (sectionMap[item.section]) {
      sectionMap[item.section].push({
        id: item.id,
        exerciseId: item.exerciseId,
        customExerciseId: item.customExerciseId,
        position: item.position,
        prescription: item.prescription,
        blockedReason: item.blockedReason || null
      });
    }
  }

  // Sort by position
  const sections = [];
  for (const [secName, secItems] of Object.entries(sectionMap)) {
    if (secItems.length > 0) {
      secItems.sort((a, b) => a.position - b.position);
      sections.push({
        section: secName,
        items: secItems
      });
    }
  }

  return sections;
}

// All endpoints require auth
router.use(requireAuth);

/**
 * GET /api/v1/plans
 * List user plans and templates.
 */
router.get('/', async (req, res, next) => {
  try {
    const { templates, cursor, limit: limitQuery } = req.query;
    const limit = Math.min(100, Math.max(1, parseInt(limitQuery, 10) || 20));

    let query = `
      SELECT wp.*,
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', pi.id,
                   'exerciseId', pi.exercise_id,
                   'customExerciseId', pi.custom_exercise_id,
                   'section', pi.section,
                   'position', pi.position,
                   'prescription', pi.prescription,
                   'blocked_reason', pi.blocked_reason
                 ) ORDER BY pi.section, pi.position
               ) FILTER (WHERE pi.id IS NOT NULL), '[]'
             ) as raw_items
      FROM workout_plans wp
      LEFT JOIN plan_items pi ON wp.id = pi.plan_id
      WHERE wp.user_id = $1
    `;
    const params = [req.user.id];

    if (templates !== undefined) {
      params.push(templates === 'true');
      query += ` AND wp.is_template = $${params.length}`;
    }

    if (cursor) {
      const decodedCursor = Buffer.from(cursor, 'base64').toString('utf-8');
      params.push(decodedCursor);
      query += ` AND wp.created_at < $${params.length}`;
    }

    query += ` GROUP BY wp.id ORDER BY wp.created_at DESC LIMIT $${params.length + 1}`;
    params.push(limit + 1);

    const { rows } = await pool.query(query, params);
    const hasNext = rows.length > limit;
    const planRows = hasNext ? rows.slice(0, limit) : rows;

    const items = [];
    for (const row of planRows) {
      const { evaluatedItems, hasBlockedItems } = await evaluatePlanItems(
        req.user.id,
        row.raw_items || []
      );
      const sections = groupSections(evaluatedItems);

      items.push({
        id: row.id,
        clientId: row.client_id || null,
        name: row.name,
        isTemplate: row.is_template,
        origin: row.origin,
        sections,
        hasBlockedItems,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString()
      });
    }

    let nextCursor = null;
    if (hasNext) {
      const lastItem = planRows[planRows.length - 1];
      nextCursor = Buffer.from(new Date(lastItem.created_at).toISOString()).toString('base64');
    }

    return res.status(200).json({ items, nextCursor });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/plans
 * Create a new plan with Idempotency-Key support and injury block check.
 */
router.post('/', async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Idempotency-Key header is required'
      });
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

    const body = planInputSchema.parse(req.body);

    // Extract all items and check for blocked exercises
    const allItems = body.sections.flatMap((s) =>
      s.items.map((item) => ({ ...item, section: s.section }))
    );

    const { evaluatedItems, hasBlockedItems } = await evaluatePlanItems(req.user.id, allItems);

    if (hasBlockedItems) {
      const blocked = evaluatedItems
        .filter((i) => i.blockedReason)
        .map((i) => ({ exerciseId: i.exerciseId, reason: i.blockedReason }));
      return res.status(422).json({
        code: 'rule_violation',
        message: 'One or more exercises are blocked by an active injury rule',
        blocked
      });
    }

    const { rows: userRows } = await pool.query(`SELECT profile_version FROM users WHERE id = $1`, [
      req.user.id
    ]);
    const profileVersion = userRows[0]?.profile_version || 1;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const planId = crypto.randomUUID();
      const planRes = await client.query(
        `INSERT INTO workout_plans (
          id, user_id, client_id, name, is_template, origin, profile_version, rule_version, content_version, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, 'manual', $6, '1.0', '1.0', now(), now())
        RETURNING *`,
        [
          planId,
          req.user.id,
          body.clientId || null,
          body.name,
          body.isTemplate || false,
          profileVersion
        ]
      );

      const createdPlan = planRes.rows[0];

      // Insert plan items
      for (const item of evaluatedItems) {
        await client.query(
          `INSERT INTO plan_items (
            user_id, plan_id, section, position, exercise_id, custom_exercise_id, prescription, blocked_reason
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            req.user.id,
            planId,
            item.section,
            item.position,
            item.exerciseId || null,
            item.customExerciseId || null,
            JSON.stringify(item.prescription),
            item.blockedReason || null
          ]
        );
      }

      const responseBody = {
        id: createdPlan.id,
        clientId: createdPlan.client_id || null,
        name: createdPlan.name,
        isTemplate: createdPlan.is_template,
        origin: createdPlan.origin,
        sections: groupSections(evaluatedItems),
        hasBlockedItems,
        createdAt: new Date(createdPlan.created_at).toISOString(),
        updatedAt: new Date(createdPlan.updated_at).toISOString()
      };

      // Store in idempotency cache
      await client.query(
        `INSERT INTO idempotency_keys (user_id, key, method, path, response_status, response_body)
         VALUES ($1, $2, 'POST', '/api/v1/plans', 201, $3)
         ON CONFLICT (user_id, key) DO UPDATE SET response_body = EXCLUDED.response_body`,
        [req.user.id, idempotencyKey, JSON.stringify(responseBody)]
      );

      await client.query('COMMIT');
      return res.status(201).json(responseBody);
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
 * GET /api/v1/plans/:id
 * Retrieve a specific plan with re-evaluated injury blocked status.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    const planRes = await pool.query(`SELECT * FROM workout_plans WHERE id = $1 AND user_id = $2`, [
      id,
      req.user.id
    ]);

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    const plan = planRes.rows[0];

    const itemsRes = await pool.query(
      `SELECT id, exercise_id, custom_exercise_id, section, position, prescription, blocked_reason
       FROM plan_items
       WHERE plan_id = $1 AND user_id = $2
       ORDER BY section, position`,
      [id, req.user.id]
    );

    const { evaluatedItems, hasBlockedItems } = await evaluatePlanItems(req.user.id, itemsRes.rows);

    return res.status(200).json({
      id: plan.id,
      clientId: plan.client_id || null,
      name: plan.name,
      isTemplate: plan.is_template,
      origin: plan.origin,
      sections: groupSections(evaluatedItems),
      hasBlockedItems,
      createdAt: new Date(plan.created_at).toISOString(),
      updatedAt: new Date(plan.updated_at).toISOString()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/plans/:id
 * Update plan details and replace items.
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }
    const body = planPatchSchema.parse(req.body);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existing = await client.query(
        `SELECT * FROM workout_plans WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [id, req.user.id]
      );

      if (existing.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
      }

      const plan = existing.rows[0];
      const newName = body.name !== undefined ? body.name : plan.name;
      const newIsTemplate = body.isTemplate !== undefined ? body.isTemplate : plan.is_template;

      await client.query(
        `UPDATE workout_plans
         SET name = $1, is_template = $2, updated_at = now()
         WHERE id = $3 AND user_id = $4`,
        [newName, newIsTemplate, id, req.user.id]
      );

      let sectionsToReturn = [];
      let hasBlocked = false;

      if (body.sections) {
        await client.query(`DELETE FROM plan_items WHERE plan_id = $1 AND user_id = $2`, [
          id,
          req.user.id
        ]);

        const allItems = body.sections.flatMap((s) =>
          s.items.map((item) => ({ ...item, section: s.section }))
        );

        const { evaluatedItems, hasBlockedItems } = await evaluatePlanItems(req.user.id, allItems);
        if (hasBlockedItems) {
          await client.query('ROLLBACK');
          const blocked = evaluatedItems
            .filter((i) => i.blockedReason)
            .map((i) => ({ exerciseId: i.exerciseId, reason: i.blockedReason }));
          return res.status(422).json({
            code: 'rule_violation',
            message: 'One or more exercises are blocked by an active injury rule',
            blocked
          });
        }
        hasBlocked = false;

        for (const item of evaluatedItems) {
          await client.query(
            `INSERT INTO plan_items (
              user_id, plan_id, section, position, exercise_id, custom_exercise_id, prescription, blocked_reason
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              req.user.id,
              id,
              item.section,
              item.position,
              item.exerciseId || null,
              item.customExerciseId || null,
              JSON.stringify(item.prescription),
              item.blockedReason || null
            ]
          );
        }

        sectionsToReturn = groupSections(evaluatedItems);
      } else {
        const existingItems = await client.query(
          `SELECT id, exercise_id, custom_exercise_id, section, position, prescription
           FROM plan_items WHERE plan_id = $1 AND user_id = $2 ORDER BY section, position`,
          [id, req.user.id]
        );
        const { evaluatedItems, hasBlockedItems } = await evaluatePlanItems(
          req.user.id,
          existingItems.rows
        );
        hasBlocked = hasBlockedItems;
        sectionsToReturn = groupSections(evaluatedItems);
      }

      await client.query('COMMIT');

      return res.status(200).json({
        id,
        clientId: plan.client_id || null,
        name: newName,
        isTemplate: newIsTemplate,
        origin: plan.origin,
        sections: sectionsToReturn,
        hasBlockedItems: hasBlocked,
        createdAt: new Date(plan.created_at).toISOString(),
        updatedAt: new Date().toISOString()
      });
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
 * DELETE /api/v1/plans/:id
 * Delete plan and cascading items.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }
    const deleteRes = await pool.query(
      `DELETE FROM workout_plans WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, req.user.id]
    );

    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/plans/generate
 * Generate a time-box plan using @fitness-hub/rules.
 */
router.post('/generate', async (req, res, next) => {
  try {
    const body = generateRequestSchema.parse(req.body);

    const { rows: libraryExercises } = await pool.query(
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

    const { injuries, rules } = await getUserInjuriesAndRules(req.user.id);

    const generated = generateTimeBoxPlan({
      minutes: body.minutes,
      place: body.place,
      equipment: body.equipment,
      goal: body.goal,
      injuries,
      libraryExercises,
      rules,
      // SECURITY S-55: use CSPRNG, never Math.random() for seeds/identifiers
      seed: body.seed ?? crypto.randomBytes(4).readUInt32BE(0)
    });

    // Format into PlanInput sections
    const warmupItems = generated.warmup.exercises.map((w, idx) => ({
      exerciseId: w.exercise.id,
      position: idx,
      prescription: {
        sets: 1,
        durationSeconds: w.durationSeconds || 60,
        restSeconds: 15
      }
    }));

    const mainItems = generated.main.exercises.map((m, idx) => ({
      exerciseId: m.exercise.id,
      position: idx,
      prescription: {
        sets: m.sets,
        reps: m.reps,
        restSeconds: m.restSeconds
      }
    }));

    const cooldownItems = generated.cooldown.exercises.map((c, idx) => ({
      exerciseId: c.exercise.id,
      position: idx,
      prescription: {
        sets: 1,
        durationSeconds: c.durationSeconds || 60,
        restSeconds: 0
      }
    }));

    const sections = [
      { section: 'warmup', items: warmupItems },
      { section: 'main', items: mainItems },
      { section: 'cooldown', items: cooldownItems }
    ].filter((s) => s.items.length > 0);

    return res.status(200).json({
      plan: {
        name: `${body.minutes}m ${body.goal.replace('_', ' ').toUpperCase()} Session`,
        isTemplate: false,
        sections
      },
      estimatedMinutes: generated.estimatedTotalMinutes,
      notes: [
        `Generated for ${body.place} with ${body.equipment.length > 0 ? body.equipment.join(', ') : 'standard gym equipment'}.`
      ],
      emptySlots: [],
      excludedForInjury: 0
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

/**
 * GET /api/v1/plans/:id/warmup
 * Generate targeted warm-up matching plan exercises.
 */
router.get('/:id/warmup', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    const planRes = await pool.query(`SELECT * FROM workout_plans WHERE id = $1 AND user_id = $2`, [
      id,
      req.user.id
    ]);

    if (planRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    const itemsRes = await pool.query(
      `SELECT exercise_id FROM plan_items WHERE plan_id = $1 AND section = 'main'`,
      [id]
    );

    const exerciseIds = itemsRes.rows.map((r) => r.exercise_id).filter(Boolean);
    const modelsMap = await getExerciseModels(exerciseIds);
    const mainExercises = Array.from(modelsMap.values());

    const { rows: libraryExercises } = await pool.query(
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

    const { injuries, rules } = await getUserInjuriesAndRules(req.user.id);

    const warmup = generateWarmUp({
      mainExercises,
      injuries,
      libraryExercises,
      rules,
      workoutMinutes: 45
    });

    return res.status(200).json({
      warmup: {
        durationSeconds: warmup.durationSeconds,
        exercises: warmup.exercises
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
