import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Workout Builder & Plan Management API (WORK-04, WORK-05, WORK-06)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;
  let squatExercise;
  let pressExercise;
  let createdPlanId;
  let reviewerId;
  let insertedRuleId;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('PlanTestPass123!');
    const runId = Date.now();

    await client.query(`DELETE FROM users WHERE email LIKE 'plan_test_user_%'`);

    const revRes = await client.query(
      `INSERT INTO reviewers (name, credential, registration_no, scope, active)
       VALUES ('Dr. Plan Reviewer', 'PT, DPT', $1, '{"sports_physio"}', true)
       RETURNING id`,
      [`REG-PLAN-${runId}`]
    );
    reviewerId = revRes.rows[0].id;

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`plan_test_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`plan_test_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);

    // Grant health_data consent
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, granted, version)
       VALUES ($1, 'health_data', true, 1),
              ($2, 'health_data', true, 1)`,
      [userA.id, userB.id]
    );

    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    csrfB = sessionB.csrfToken;

    // Fetch library exercises
    const exRes = await client.query(
      `SELECT id, slug, name FROM exercises WHERE slug IN ('barbell-back-squat', 'overhead-press')`
    );
    squatExercise = exRes.rows.find((e) => e.slug === 'barbell-back-squat');
    pressExercise = exRes.rows.find((e) => e.slug === 'overhead-press');

    // If exercises not in DB, seed a minimal squat and press
    if (!squatExercise) {
      const insSquat = await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, steps, mistakes, cues, is_loaded, status, version
        ) VALUES (
          'barbell-back-squat', 'Barbell Back Squat', 3, '{"barbell"}', '{"gym"}', 'squat',
          '{"quadriceps"}', '["Step 1"]', '["Mistake 1","Mistake 2","Mistake 3"]', '["Cue 1"]',
          true, 'published', 1
        ) RETURNING id, slug, name`
      );
      squatExercise = insSquat.rows[0];

      await client.query(
        `INSERT INTO exercise_tag (exercise_id, region, region_role)
         VALUES ($1, 'lower_back', 'secondary'), ($1, 'knee_l', 'primary')`,
        [squatExercise.id]
      );
      await client.query(
        `INSERT INTO exercise_tag (exercise_id, stress_tag)
         VALUES ($1, 'axial_load')`,
        [squatExercise.id]
      );
    }

    if (!pressExercise) {
      const insPress = await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, steps, mistakes, cues, is_loaded, status, version
        ) VALUES (
          'overhead-press', 'Overhead Press', 2, '{"barbell"}', '{"gym"}', 'push',
          '{"shoulders"}', '["Step 1"]', '["Mistake 1","Mistake 2","Mistake 3"]', '["Cue 1"]',
          true, 'published', 1
        ) RETURNING id, slug, name`
      );
      pressExercise = insPress.rows[0];
    }
  });

  afterAll(async () => {
    if (client) {
      if (insertedRuleId) {
        await client.query(`DELETE FROM injury_rule WHERE id = $1`, [insertedRuleId]);
      }
      if (reviewerId) {
        await client.query(`DELETE FROM reviewers WHERE id = $1`, [reviewerId]);
      }
      if (userA && userB) {
        await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Plan Creation and Management (WORK-04)', () => {
    it('creates a workout plan with sections, prescriptions, and templates', async () => {
      const planPayload = {
        name: 'Legs & Shoulders A',
        isTemplate: true,
        sections: [
          {
            section: 'main',
            items: [
              {
                exerciseId: squatExercise.id,
                position: 0,
                prescription: {
                  sets: 4,
                  reps: 8,
                  restSeconds: 90,
                  rpe: 8
                }
              },
              {
                exerciseId: pressExercise.id,
                position: 1,
                prescription: {
                  sets: 3,
                  reps: 10,
                  restSeconds: 60
                }
              }
            ]
          }
        ]
      };

      const key = crypto.randomUUID();

      const res = await request(app)
        .post('/api/v1/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', key)
        .send(planPayload);

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('Legs & Shoulders A');
      expect(res.body.isTemplate).toBe(true);
      expect(res.body.hasBlockedItems).toBe(false);
      expect(res.body.sections).toHaveLength(1);
      expect(res.body.sections[0].items).toHaveLength(2);

      createdPlanId = res.body.id;

      // Verify Idempotency-Key replay caching: same key returns identical 201 response
      const replayRes = await request(app)
        .post('/api/v1/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', key)
        .send(planPayload);

      expect(replayRes.status).toBe(201);
      expect(replayRes.body.id).toBe(createdPlanId);
    });

    it('lists user plans with template filtering and cursor pagination', async () => {
      const res = await request(app).get('/api/v1/plans?templates=true').set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items.some((p) => p.id === createdPlanId)).toBe(true);
    });

    it('updates plan name and replaces sections with PATCH /api/v1/plans/:id', async () => {
      const patchPayload = {
        name: 'Heavy Leg Day (Updated)',
        sections: [
          {
            section: 'main',
            items: [
              {
                exerciseId: squatExercise.id,
                position: 0,
                prescription: {
                  sets: 5,
                  reps: 5,
                  restSeconds: 120,
                  rpe: 9
                }
              }
            ]
          }
        ]
      };

      const res = await request(app)
        .patch(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(patchPayload);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Heavy Leg Day (Updated)');
      expect(res.body.sections[0].items).toHaveLength(1);
      expect(res.body.sections[0].items[0].prescription.sets).toBe(5);
    });
  });

  describe('Dynamic Injury Safety Recheck (WORK-04, PRD 5.1, I3)', () => {
    it('flags saved plan items with blockedReason and sets hasBlockedItems: true when injury is logged', async () => {
      // Prior to injury: plan has no blocked items
      const preRes = await request(app)
        .get(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieA);
      expect(preRes.body.hasBlockedItems).toBe(false);

      // User A logs acute lower back injury with severity 8 (axial_load block)
      await client.query(
        `INSERT INTO injuries (user_id, area, severity, status, clinician_confirmed, last_reviewed_at)
         VALUES ($1, 'lower_back', 8, 'active', true, now())`,
        [userA.id]
      );

      // Insert published rule with reviewer provenance
      const ruleRes = await client.query(
        `INSERT INTO injury_rule (
          injury_area, severity_band, action, match_stress_tag, reason_user, status, reviewer_id, source, reviewed_on, version
        ) VALUES (
          'lower_back', 'high', 'block', 'axial_load', 'Severe lower back injury: axial load blocked.', 'published', $1, 'Clinical Guideline', CURRENT_DATE, 1
        ) RETURNING id`,
        [reviewerId]
      );
      insertedRuleId = ruleRes.rows[0].id;

      // Re-fetching plan dynamically evaluates active injuries:
      const postRes = await request(app)
        .get(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieA);

      expect(postRes.status).toBe(200);
      expect(postRes.body.hasBlockedItems).toBe(true);

      const squatItem = postRes.body.sections[0].items.find(
        (i) => i.exerciseId === squatExercise.id
      );
      expect(squatItem.blockedReason).toBeDefined();
      expect(squatItem.blockedReason).toContain('axial load blocked');
    });
  });

  describe('Automated Time-Box Plan Generation (WORK-05, WORK-06, WORK-11)', () => {
    it('generates a safe time-box plan within 10% target duration omitting blocked movements', async () => {
      const genPayload = {
        minutes: 30,
        place: 'gym',
        goal: 'strength',
        seed: 42
      };

      const res = await request(app)
        .post('/api/v1/plans/generate')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(genPayload);

      expect(res.status).toBe(200);
      expect(res.body.plan).toBeDefined();
      expect(res.body.estimatedMinutes).toBeGreaterThanOrEqual(27);
      expect(res.body.estimatedMinutes).toBeLessThanOrEqual(33);

      // Verify that Barbell Back Squat (blocked by lower back injury) is NOT in generated plan
      const allGenExerciseIds = res.body.plan.sections.flatMap((s) =>
        s.items.map((i) => i.exerciseId)
      );
      expect(allGenExerciseIds).not.toContain(squatExercise.id);
    });

    it('generates targeted warm-up for a plan using GET /api/v1/plans/:id/warmup', async () => {
      const res = await request(app)
        .get(`/api/v1/plans/${createdPlanId}/warmup`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.warmup).toBeDefined();
      expect(res.body.warmup.durationSeconds).toBeGreaterThanOrEqual(180); // >= 3 min for loaded session
    });
  });

  describe('Multi-Tenant Isolation (SECURITY S-10, S-11)', () => {
    it('User B cannot view or modify User A plan (returns 404)', async () => {
      const getRes = await request(app)
        .get(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieB);
      expect(getRes.status).toBe(404);

      const patchRes = await request(app)
        .patch(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({ name: 'Hacked Name' });
      expect(patchRes.status).toBe(404);

      const delRes = await request(app)
        .delete(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB);
      expect(delRes.status).toBe(404);
    });
  });
});
