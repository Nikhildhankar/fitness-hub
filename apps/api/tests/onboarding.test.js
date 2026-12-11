import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { hashPassword } from '../src/auth/password.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { createSession } from '../src/auth/sessions.js';
import { ingestExercises } from '../src/exercises/ingest.js';

describe('Phase 4: Intake & Onboarding API (PLAT-03, WORK-05, Brief Phase 4)', () => {
  let client;
  let userId;
  let authCookie;
  let csrfToken;

  beforeAll(async () => {
    await migrate();
    await ingestExercises();

    client = await pool.connect();
    userId = crypto.randomUUID();
    const pwdHash = await hashPassword('IntakePassword123!');

    const testEmail = `intake_${crypto.randomUUID()}@example.com`;
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name, email_verified_at)
      VALUES (${userId}, ${testEmail}, ${pwdHash}, ${Buffer.from('dummy_dob')}, 'Intake Tester', now())
    `.execute(db);

    await createUserKey(db, userId);

    const session = await createSession(db, userId, { ip: '127.0.0.1' });
    authCookie = `session_id=${session.sessionToken}`;
    csrfToken = session.csrfToken;
  });

  afterAll(async () => {
    if (userId) {
      await sql`DELETE FROM users WHERE id = ${userId}`.execute(db);
    }
    if (client) {
      client.release();
    }
  });

  it('GET /api/v1/me/onboarding returns initial step 1 and completed=false', async () => {
    const res = await request(app).get('/api/v1/me/onboarding').set('Cookie', [authCookie]);

    expect(res.status).toBe(200);
    expect(res.body.currentStep).toBe(1);
    expect(res.body.completed).toBe(false);
    expect(res.body.stepData).toEqual({});
  });

  it('PUT /api/v1/me/onboarding/2 saves step data and updates currentStep', async () => {
    const res = await request(app)
      .put('/api/v1/me/onboarding/2')
      .set('Cookie', [authCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ goal: 'hypertrophy', equipment: ['barbell', 'dumbbell'] });

    expect(res.status).toBe(200);
    expect(res.body.currentStep).toBeGreaterThanOrEqual(2);
    expect(res.body.stepData['2']).toEqual({
      goal: 'hypertrophy',
      equipment: ['barbell', 'dumbbell']
    });
  });

  it('POST /api/v1/me/onboarding/complete rejects when age is not confirmed', async () => {
    const res = await request(app)
      .post('/api/v1/me/onboarding/complete')
      .set('Cookie', [authCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({
        ageConfirmed: false,
        goal: 'hypertrophy'
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('POST /api/v1/me/onboarding/complete returns 422 if red flags are present without acknowledgement', async () => {
    const res = await request(app)
      .post('/api/v1/me/onboarding/complete')
      .set('Cookie', [authCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({
        ageConfirmed: true,
        injury: {
          area: 'knee_r',
          severity: 7,
          redFlags: true,
          redFlagsAcknowledged: false
        }
      });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe('RED_FLAG_STOP');
  });

  it('POST /api/v1/me/onboarding/complete completes onboarding, creates knee injury (sev >= 5), and generates plan filtering deep-knee loads', async () => {
    const res = await request(app)
      .post('/api/v1/me/onboarding/complete')
      .set('Cookie', [authCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({
        ageConfirmed: true,
        consents: { health_data: true, photos: false, reminders: true },
        goal: 'hypertrophy',
        experience: 'intermediate',
        equipment: ['barbell', 'dumbbell', 'bodyweight'],
        maxSessionsPerWeek: 4,
        minutes: 45,
        injury: {
          area: 'knee_r',
          severity: 6,
          side: 'right',
          clinicianConfirmed: true,
          redFlags: false
        }
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.completed).toBe(true);
    expect(res.body.plan).toBeDefined();
    expect(res.body.injury).toBeDefined();
    expect(res.body.injury.area).toBe('knee_r');
    expect(res.body.injury.severity).toBe(6);

    // Verify generated plan items in database: NO deep_knee_flexion exercises allowed
    const planItemsRes = await client.query(
      `SELECT pi.*, et.stress_tag
       FROM plan_items pi
       LEFT JOIN exercise_tag et ON pi.exercise_id = et.exercise_id AND et.stress_tag = 'deep_knee_flexion'
       WHERE pi.plan_id = $1`,
      [res.body.plan.id]
    );

    const hasDeepKneeFlexion = planItemsRes.rows.some(
      (row) => row.stress_tag === 'deep_knee_flexion'
    );
    expect(hasDeepKneeFlexion).toBe(false);

    // Verify onboarding state in user_onboarding
    const checkOnboarding = await client.query(
      `SELECT completed_at, current_step FROM user_onboarding WHERE user_id = $1`,
      [userId]
    );
    expect(checkOnboarding.rows[0].completed_at).not.toBeNull();
  });
});
