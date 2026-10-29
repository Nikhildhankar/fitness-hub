import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Phase D: Plan Area, Session Snapshot, Resilient Sync & Isolation', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;
  let testExercise;
  let runId;

  beforeAll(async () => {
    client = await pool.connect();
    runId = Date.now();
    const pwdHash = await hashPassword('PhaseDPass123!');

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc, profile_version)
       VALUES ($1, $2, 'user', $3, 1)
       RETURNING id, email`,
      [`phase_d_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc, profile_version)
       VALUES ($1, $2, 'user', $3, 1)
       RETURNING id, email`,
      [`phase_d_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);

    // Seed consent for both users
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, granted, version)
       VALUES ($1, 'health_data', true, 1),
              ($2, 'health_data', true, 1)`,
      [userA.id, userB.id]
    );

    // Establish authenticated sessions for User A and User B
    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    csrfB = sessionB.csrfToken;

    // Fetch or seed an exercise
    const exRes = await client.query(`SELECT id, slug, name FROM exercises LIMIT 1`);
    if (exRes.rows.length > 0) {
      testExercise = exRes.rows[0];
    } else {
      const ins = await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, steps, mistakes, cues, is_loaded, status, version
        ) VALUES (
          'phase-d-pushup', 'Phase D Pushup', 1, '{"bodyweight"}', '{"home"}', 'push',
          '{"chest"}', '["Down","Up"]', '["Sagging hips"]', '["Core tight"]',
          false, 'published', 1
        ) RETURNING id, slug, name`
      );
      testExercise = ins.rows[0];
    }
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query('DELETE FROM users WHERE id IN ($1, $2)', [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Session Snapshot at Start (Phase D requirement)', () => {
    let createdPlanId;
    let startedSessionId;

    it('creates a workout plan for User A', async () => {
      const res = await request(app)
        .post('/api/v1/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          name: 'Upper Hypertrophy V1',
          isTemplate: false,
          sections: [
            {
              section: 'main',
              items: [
                {
                  exerciseId: testExercise.id,
                  position: 0,
                  prescription: { sets: 3, reps: 10, rpe: 8 },
                },
              ],
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      createdPlanId = res.body.id;
    });

    it('saves planSnapshot automatically when User A starts a session with planId', async () => {
      const clientSessionUuid = crypto.randomUUID();
      const res = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: clientSessionUuid,
          planId: createdPlanId,
          startedAt: new Date().toISOString(),
          localDate: '2026-10-29',
        });

      expect(res.status).toBe(201);
      const session = res.body.data || res.body;
      expect(session.id).toBeDefined();
      startedSessionId = session.id;
      expect(session.planSnapshot).toBeDefined();
      expect(session.planSnapshot.name).toBe('Upper Hypertrophy V1');
      expect(session.planSnapshot.items).toBeDefined();
    });

    it('preserves the original session snapshot even after User A updates the underlying plan', async () => {
      // 1. Update the plan name
      const updateRes = await request(app)
        .patch(`/api/v1/plans/${createdPlanId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          name: 'Completely Changed Plan Name',
        });
      expect(updateRes.status).toBe(200);

      // 2. Fetch the session and verify its planSnapshot remains frozen at original
      const sessionRes = await request(app)
        .get(`/api/v1/sessions/${startedSessionId}`)
        .set('Cookie', cookieA);

      expect(sessionRes.status).toBe(200);
      const session = sessionRes.body.data || sessionRes.body;
      expect(session.planSnapshot).toBeDefined();
      expect(session.planSnapshot.name).toBe('Upper Hypertrophy V1');
      expect(session.planSnapshot.name).not.toBe('Completely Changed Plan Name');
    });

    it('accepts explicit client-provided planSnapshot for offline session creation', async () => {
      const customSnapshot = {
        name: 'Offline Generated Plan',
        routineId: 'custom-routine-123',
        exercises: [{ id: testExercise.id, name: 'Offline Pushup', sets: 4 }],
      };

      const res = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: crypto.randomUUID(),
          startedAt: new Date().toISOString(),
          localDate: '2026-10-29',
          planSnapshot: customSnapshot,
        });

      expect(res.status).toBe(201);
      const session = res.body.data || res.body;
      expect(session.planSnapshot).toEqual(customSnapshot);
    });
  });

  describe('Check-In Endpoint with Per-Injury Severity Rating (0-10)', () => {
    let injuryId;

    beforeAll(async () => {
      const injRes = await request(app)
        .post('/api/v1/injuries')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          area: 'shoulder_l',
          side: 'left',
          severity: 3,
          status: 'active',
        });
      expect(injRes.status).toBe(201);
      injuryId = injRes.body.id;
    });

    it('accepts weekly check-in with pain slider score per injured region', async () => {
      const weekStart = '2026-10-19';
      const res = await request(app)
        .put(`/api/v1/checkins/${weekStart}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          weightKg: 78.5,
          pain: 4,
          energy: 4,
          injuryStatus: [
            {
              injuryId,
              severity: 4,
              status: 'recovering',
            },
          ],
          note: 'Left shoulder feels much more stable after rotator cuff external rotations.',
        });

      expect(res.status).toBe(200);
      expect(res.body.weekStart).toBe(weekStart);
      expect(res.body.weightKg).toBe(78.5);
      expect(res.body.pain).toBe(4);
      expect(res.body.injuryStatus).toBeDefined();
      expect(res.body.injuryStatus[0].injuryId).toBe(injuryId);
      expect(res.body.injuryStatus[0].severity).toBe(4);
      expect(res.body.injuryStatus[0].status).toBe('recovering');
    });
  });

  describe('Multi-Tenant Two-User Data Isolation', () => {
    let userASessionId;
    let userAPlanId;
    const weekStart = '2026-10-26';

    beforeAll(async () => {
      // Create resources for User A
      const planRes = await request(app)
        .post('/api/v1/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          name: 'User A Secret Plan',
          isTemplate: false,
          sections: [
            {
              section: 'main',
              items: [
                {
                  exerciseId: testExercise.id,
                  position: 0,
                  prescription: { sets: 3, reps: 8 },
                },
              ],
            },
          ],
        });
      expect(planRes.status).toBe(201);
      userAPlanId = planRes.body.id;

      const sessRes = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: crypto.randomUUID(),
          planId: userAPlanId,
          startedAt: new Date().toISOString(),
          localDate: '2026-10-26',
        });
      const sess = sessRes.body.data || sessRes.body;
      userASessionId = sess.id;

      await request(app)
        .put(`/api/v1/checkins/${weekStart}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          weightKg: 82.0,
          pain: 1,
          energy: 5,
        });
    });

    it('returns 404 when User B attempts to access User A session', async () => {
      const res = await request(app)
        .get(`/api/v1/sessions/${userASessionId}`)
        .set('Cookie', cookieB);

      expect(res.status).toBe(404);
    });

    it('returns 404 when User B attempts to log sets into User A session', async () => {
      const res = await request(app)
        .post(`/api/v1/sessions/${userASessionId}/sets`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({
          clientId: crypto.randomUUID(),
          exerciseId: testExercise.id,
          setIndex: 0,
          reps: 10,
          weightKg: 100,
        });

      expect(res.status).toBe(404);
    });

    it('returns 404 when User B attempts to access User A workout plan', async () => {
      const res = await request(app)
        .get(`/api/v1/plans/${userAPlanId}`)
        .set('Cookie', cookieB);

      expect(res.status).toBe(404);
    });

    it('returns 404 when User B attempts to patch User A workout plan', async () => {
      const res = await request(app)
        .patch(`/api/v1/plans/${userAPlanId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({
          name: 'Hacked Plan Name',
        });

      expect(res.status).toBe(404);
    });

    it('ensures User B check-in list contains zero data from User A', async () => {
      const res = await request(app)
        .get('/api/v1/checkins')
        .set('Cookie', cookieB);

      expect(res.status).toBe(200);
      const items = res.body.items || res.body || [];
      expect(items.length).toBe(0);
    });

    it('ensures User B session list contains zero items from User A', async () => {
      const res = await request(app)
        .get('/api/v1/sessions')
        .set('Cookie', cookieB);

      expect(res.status).toBe(200);
      const items = res.body.items || res.body || [];
      const sessionIds = items.map(s => s.id);
      expect(sessionIds).not.toContain(userASessionId);
    });
  });
});
