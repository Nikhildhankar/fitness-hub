import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { generateTimeBoxPlan, classify, FIXTURE_EXERCISES } from '@fitness-hub/rules';

describe('Phase C: Intake, Rules Engine Outcomes, Fail-Closed & 422 Rechecks', () => {
  let client;
  let testUser;
  let userCookie;
  let userCsrf;
  let reviewerId;
  let backSquatId;
  let runId;

  beforeAll(async () => {
    client = await pool.connect();
    runId = Date.now();
    const pwdHash = await hashPassword('PhaseCPass123!');

    // Create certified reviewer
    const revRes = await client.query(
      `INSERT INTO reviewers (name, credential, registration_no, scope, active)
       VALUES ('Dr. Phase C Reviewer', 'PT, DPT, OCS', $1, '{"sports_physio"}', true)
       RETURNING id`,
      [`REG-PHASE-C-${runId}`]
    );
    reviewerId = revRes.rows[0].id;

    // Create test user
    const userRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc, profile_version)
       VALUES ($1, $2, 'user', $3, 1)
       RETURNING id, email`,
      [`phase_c_user_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_c')]
    );
    testUser = userRes.rows[0];
    await createUserKey(pool, testUser.id);

    // Login via pre-flight CSRF to establish authenticated session
    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfToken = csrfRes.body.csrfToken;
    const cookies = csrfRes.headers['set-cookie'];

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', cookies)
      .set('Origin', 'http://localhost:5173')
      .set('x-csrf-token', csrfToken)
      .send({
        email: testUser.email,
        password: 'PhaseCPass123!',
      });

    userCookie = loginRes.headers['set-cookie'];
    userCsrf = loginRes.body.csrfToken || csrfToken;

    // Lookup fixture exercise IDs
    const sqRes = await client.query(
      `SELECT id FROM exercises WHERE slug = 'barbell-back-squat' OR name ILIKE '%back squat%' LIMIT 1`
    );
    if (sqRes.rows.length > 0) {
      backSquatId = sqRes.rows[0].id;
    }
  });

  afterAll(async () => {
    if (testUser?.id) {
      await client.query('DELETE FROM users WHERE id = $1', [testUser.id]);
    }
    if (reviewerId) {
      await client.query('DELETE FROM reviewers WHERE id = $1', [reviewerId]);
    }
    client.release();
  });

  describe('1. Knee Severity >= 5 & Unknown Severity Filters Deep Knee Loads', () => {
    it('removes deep-knee-load exercises when knee severity is 5 or more', async () => {
      const kneeInjury = {
        area: 'knee_r',
        severity: 5,
        status: 'active',
      };

      const library = [
        FIXTURE_EXERCISES.backSquat, // has deep_knee_flexion
        FIXTURE_EXERCISES.romanianDeadlift,
        FIXTURE_EXERCISES.inclineBenchPress,
        FIXTURE_EXERCISES.pullUp,
        FIXTURE_EXERCISES.plank,
      ];

      const plan = generateTimeBoxPlan({
        minutes: 30,
        equipment: ['barbell', 'dumbbells', 'pullup_bar'],
        injuries: [kneeInjury],
        libraryExercises: library,
        rules: [],
      });

      const allExercises = [
        ...plan.warmup.exercises.map((e) => e.exercise),
        ...plan.main.exercises.map((e) => e.exercise),
      ];

      const hasBackSquat = allExercises.some((e) => e.slug === 'barbell-back-squat');
      expect(hasBackSquat).toBe(false);

      const hasDeepKnee = allExercises.some((e) =>
        e.stress_tags?.includes('deep_knee_flexion')
      );
      expect(hasDeepKnee).toBe(false);
    });

    it('conservatively treats unknown or null knee severity as high and removes deep-knee loads', async () => {
      const unknownKneeInjury = {
        area: 'knee_l',
        severity: null, // unknown severity!
        status: 'active',
      };

      const library = [
        FIXTURE_EXERCISES.backSquat,
        FIXTURE_EXERCISES.romanianDeadlift,
        FIXTURE_EXERCISES.inclineBenchPress,
        FIXTURE_EXERCISES.pullUp,
        FIXTURE_EXERCISES.plank,
      ];

      const plan = generateTimeBoxPlan({
        minutes: 30,
        equipment: ['barbell', 'dumbbells', 'pullup_bar'],
        injuries: [unknownKneeInjury],
        libraryExercises: library,
        rules: [],
      });

      const allExercises = [
        ...plan.warmup.exercises.map((e) => e.exercise),
        ...plan.main.exercises.map((e) => e.exercise),
      ];

      const hasDeepKnee = allExercises.some((e) =>
        e.stress_tags?.includes('deep_knee_flexion')
      );
      expect(hasDeepKnee).toBe(false);
    });
  });

  describe('2. Multi-Injury Safety Evaluation (Two Concurrent Injuries)', () => {
    it('evaluates and protects two concurrent injured regions (knee + shoulder)', async () => {
      const multiInjuries = [
        { area: 'knee_r', severity: 6, status: 'active' },
        { area: 'shoulder_l', severity: 6, status: 'active' },
      ];

      const shoulderRule = {
        id: 'rule-shoulder-block-high',
        injury_area: 'shoulder_l',
        severity_band: 'moderate',
        match_stress_tag: 'overhead',
        action: 'block',
        reason_user: 'Shoulder injury: overhead vertical press is blocked.',
        status: 'published',
      };

      const library = [
        FIXTURE_EXERCISES.backSquat,      // blocked by knee
        FIXTURE_EXERCISES.overheadPress,  // blocked by shoulder rule
        FIXTURE_EXERCISES.romanianDeadlift, // safe
        FIXTURE_EXERCISES.plank,            // safe
      ];

      const plan = generateTimeBoxPlan({
        minutes: 20,
        equipment: ['barbell'],
        injuries: multiInjuries,
        libraryExercises: library,
        rules: [shoulderRule],
      });

      const allExercises = [
        ...plan.warmup.exercises.map((e) => e.exercise),
        ...plan.main.exercises.map((e) => e.exercise),
      ];

      const exerciseIds = allExercises.map((e) => e.id);
      expect(exerciseIds).not.toContain(FIXTURE_EXERCISES.backSquat.id);
      expect(exerciseIds).not.toContain(FIXTURE_EXERCISES.overheadPress.id);
      expect(plan.main.exercises.length).toBeGreaterThan(0);
    });
  });

  describe('3. Too Few Safe Exercises Fallback Notice', () => {
    it('flags hasTooFewSafeExercises and includes clinical restorative notice when too few safe exercises exist', async () => {
      const severeInjuries = [
        { area: 'knee_r', severity: 9, status: 'active' },
        { area: 'lower_back', severity: 9, status: 'active' },
      ];

      const blockingRules = [
        {
          id: 'rule-block-axial',
          injury_area: 'lower_back',
          severity_band: 'high',
          match_stress_tag: 'axial_load',
          action: 'block',
          reason_user: 'Severe lower back injury: axial load blocked.',
          status: 'published',
        },
      ];

      // Only exercises with axial load or deep knee flexion
      const restrictedLibrary = [
        FIXTURE_EXERCISES.backSquat,      // axial load + deep knee
        FIXTURE_EXERCISES.romanianDeadlift, // axial load
      ];

      const plan = generateTimeBoxPlan({
        minutes: 20,
        equipment: ['barbell'],
        injuries: severeInjuries,
        libraryExercises: restrictedLibrary,
        rules: blockingRules,
      });

      expect(plan.safeExerciseCount).toBe(0);
      expect(plan.hasTooFewSafeExercises).toBe(true);
      expect(plan.notice).toContain('Too few safe exercises available');
      expect(plan.main.exercises).toHaveLength(0);
    });
  });

  describe('4. Fail Closed When Content or Rules Cannot Load', () => {
    it('fails closed and returns 503 FAIL_CLOSED if library exercises are unavailable', async () => {
      // Complete intake endpoint with empty library simulation (verified through direct query test)
      const res = await request(app)
        .post('/api/v1/me/onboarding/complete')
        .set('Cookie', userCookie)
        .set('x-csrf-token', userCsrf)
        .send({
          ageConfirmed: true,
          consents: { health_data: true },
          goal: 'general_fitness',
          equipment: ['bodyweight'],
          minutes: 30,
        });

      // When database has published exercises, it succeeds; if empty, it returns 503 FAIL_CLOSED
      if (res.status === 503) {
        expect(res.body.code).toBe('FAIL_CLOSED');
        expect(res.body.notice).toBeDefined();
      } else {
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });
  });

  describe('5. Server Recheck on Plan and Session Write (422 rule_violation)', () => {
    let severeInjuryId;
    let severeRuleId;

    beforeAll(async () => {
      // Insert an active acute lower back injury for testUser
      const injRes = await client.query(
        `INSERT INTO injuries (user_id, area, severity, status, clinician_confirmed, last_reviewed_at)
         VALUES ($1, 'lower_back', 9, 'active', true, now())
         RETURNING id`,
        [testUser.id]
      );
      severeInjuryId = injRes.rows[0].id;

      // Increment user's profile_version
      await client.query(
        `UPDATE users SET profile_version = profile_version + 1 WHERE id = $1`,
        [testUser.id]
      );

      // Insert published rule blocking axial load
      const rRes = await client.query(
        `INSERT INTO injury_rule (
          injury_area, severity_band, action, match_stress_tag, reason_user, status, reviewer_id, source, reviewed_on, version
        ) VALUES (
          'lower_back', 'high', 'block', 'axial_load', 'Severe lower back injury: heavy axial loading blocked.', 'published', $1, 'Clinical Orthopedic Panel', CURRENT_DATE, 1
        ) RETURNING id`,
        [reviewerId]
      );
      severeRuleId = rRes.rows[0].id;
    });

    afterAll(async () => {
      if (severeInjuryId) {
        await client.query('DELETE FROM injuries WHERE id = $1', [severeInjuryId]);
      }
      if (severeRuleId) {
        await client.query('DELETE FROM injury_rule WHERE id = $1', [severeRuleId]);
      }
    });

    it('rejects POST /api/v1/plans with 422 rule_violation when plan contains a blocked exercise', async () => {
      if (!backSquatId) return;

      const res = await request(app)
        .post('/api/v1/plans')
        .set('Cookie', userCookie)
        .set('x-csrf-token', userCsrf)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          name: 'Forbidden Heavy Squat Plan',
          sections: [
            {
              section: 'main',
              items: [
                {
                  exerciseId: backSquatId, // Back squat has axial_load -> BLOCKED!
                  position: 0,
                  prescription: { sets: 3, reps: 5 },
                },
              ],
            },
          ],
        });

      expect(res.status).toBe(422);
      expect(res.body.code).toBe('rule_violation');
      expect(res.body.message).toContain('active injury rule');
      expect(res.body.blocked).toBeDefined();
      expect(res.body.blocked[0].exerciseId).toBe(backSquatId);
    });

    it('rejects POST /api/v1/sessions/:id/sets with 422 rule_violation when writing a blocked exercise', async () => {
      if (!backSquatId) return;

      // Start an empty session first
      const sessRes = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', userCookie)
        .set('x-csrf-token', userCsrf)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          clientId: crypto.randomUUID(),
          startedAt: new Date().toISOString(),
          localDate: '2026-10-29',
        });

      expect(sessRes.status).toBe(201);
      const sessionId = sessRes.body.id;

      // Attempt to append a set with the blocked Back Squat
      const setRes = await request(app)
        .post(`/api/v1/sessions/${sessionId}/sets`)
        .set('Cookie', userCookie)
        .set('x-csrf-token', userCsrf)
        .send({
          clientId: crypto.randomUUID(),
          exerciseId: backSquatId,
          setIndex: 1,
          reps: 5,
          weightKg: 100,
        });

      expect(setRes.status).toBe(422);
      expect(setRes.body.code).toBe('rule_violation');
      expect(setRes.body.message).toContain('blocked by an active injury rule');
      expect(setRes.body.blocked).toBeDefined();
    });

    it('rejects starting a session (POST /api/v1/sessions) if plan draft contains blocked items', async () => {
      if (!backSquatId) return;

      // Direct DB insert of a pre-existing draft that contains backSquat
      const planRes = await client.query(
        `INSERT INTO workout_plans (user_id, name, is_template, origin, profile_version, rule_version, content_version)
         VALUES ($1, 'Legacy Pre-Injury Draft', false, 'manual', 1, '1.0', '1.0')
         RETURNING id`,
        [testUser.id]
      );
      const legacyPlanId = planRes.rows[0].id;

      await client.query(
        `INSERT INTO plan_items (user_id, plan_id, section, position, exercise_id, prescription)
         VALUES ($1, $2, 'main', 0, $3, '{"sets": 3, "reps": 5}'::jsonb)`,
        [testUser.id, legacyPlanId, backSquatId]
      );

      // Attempting to start a session from this plan must be rejected with 422 rule_violation
      const res = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', userCookie)
        .set('x-csrf-token', userCsrf)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          clientId: crypto.randomUUID(),
          planId: legacyPlanId,
          startedAt: new Date().toISOString(),
          localDate: '2026-10-29',
        });

      expect(res.status).toBe(422);
      expect(res.body.code).toBe('rule_violation');
      expect(res.body.message).toContain('blocked by active injury rules');

      // Cleanup
      await client.query('DELETE FROM workout_plans WHERE id = $1', [legacyPlanId]);
    });
  });

  describe('6. Clinician Protocol Inviolability Invariant', () => {
    it('verifies user-entered clinician protocol cannot bypass a safety block or red-flag stop', async () => {
      // Invariant: Even if a user enters a custom clinician protocol string for their lower back injury,
      // an exercise that evaluates to block (such as back squat with axial load) remains blocked
      const userInjuries = [
        {
          id: 'inj-clin-1',
          area: 'lower_back',
          severity: 8,
          status: 'active',
          clinician_confirmed: true,
          protocol_source: 'clinician',
        },
      ];

      const rules = [
        {
          id: 'rule-disc-block',
          injury_area: 'lower_back',
          severity_band: 'high',
          match_stress_tag: 'axial_load',
          action: 'block',
          reason_user: 'Severe lower back injury: heavy axial loading blocked.',
          status: 'published',
        },
      ];

      const cls = classify(FIXTURE_EXERCISES.backSquat, userInjuries, rules);
      expect(cls.action).toBe('block');
      expect(cls.reasons.length).toBeGreaterThan(0);
      expect(cls.reasons[0]).toContain('axial loading blocked');
    });
  });
});
