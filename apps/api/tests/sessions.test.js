import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Workout Sessions & Sets API (WORK-07)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;
  let benchExercise;
  let activeSessionId;
  let loggedSetId;
  let sessionClientUuid;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('SessTestPass123!');
    const runId = Date.now();

    await client.query(`DELETE FROM users WHERE email LIKE 'sess_test_user_%'`);

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`sess_test_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`sess_test_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);

    // Consents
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

    // Fetch or seed bench press exercise
    const exRes = await client.query(
      `SELECT id, slug FROM exercises WHERE slug = 'dumbbell-bench-press'`
    );
    if (exRes.rows.length > 0) {
      benchExercise = exRes.rows[0];
    } else {
      const ins = await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, steps, mistakes, cues, is_loaded, status, version
        ) VALUES (
          'dumbbell-bench-press', 'Dumbbell Bench Press', 2, '{"dumbbell"}', '{"gym"}', 'push',
          '{"chest"}', '["Step 1"]', '["Mistake 1","Mistake 2","Mistake 3"]', '["Cue 1"]',
          true, 'published', 1
        ) RETURNING id, slug`
      );
      benchExercise = ins.rows[0];
    }
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Session Lifecycle and Idempotency', () => {
    it('creates a workout session with client_id and Idempotency-Key deduplication', async () => {
      sessionClientUuid = crypto.randomUUID();
      const idempotencyKey = crypto.randomUUID();

      const payload = {
        clientId: sessionClientUuid,
        startedAt: new Date().toISOString(),
        localDate: '2026-10-26',
      };

      // Initial call
      const res1 = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload);

      expect(res1.status).toBe(201);
      expect(res1.body.id).toBeDefined();
      expect(res1.body.clientId).toBe(sessionClientUuid);
      expect(res1.body.status).toBe('in_progress');

      activeSessionId = res1.body.id;

      // Duplicate replay with same Idempotency-Key and payload
      const res2 = await request(app)
        .post('/api/v1/sessions')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload);

      expect(res2.status).toBe(201);
      expect(res2.body.id).toBe(activeSessionId);
    });

    it('lists user sessions with cursor pagination', async () => {
      const res = await request(app)
        .get('/api/v1/sessions')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.items).toBeInstanceOf(Array);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.items[0].id).toBe(activeSessionId);
    });
  });

  describe('Exercise Sets Logging and Mutations', () => {
    it('logs an exercise set with idempotency by client_id', async () => {
      const setClientUuid = crypto.randomUUID();
      const idempotencyKey = crypto.randomUUID();

      const setPayload = {
        clientId: setClientUuid,
        exerciseId: benchExercise.id,
        setIndex: 0,
        reps: 10,
        weightKg: 24.0,
        durationSeconds: 45,
        rpe: 8,
        isWarmup: false,
      };

      const res1 = await request(app)
        .post(`/api/v1/sessions/${activeSessionId}/sets`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(setPayload);

      expect(res1.status).toBe(201);
      expect(res1.body.id).toBeDefined();
      expect(res1.body.clientId).toBe(setClientUuid);
      expect(res1.body.reps).toBe(10);
      expect(res1.body.weightKg).toBe(24.0);

      loggedSetId = res1.body.id;

      // Replay identical set
      const res2 = await request(app)
        .post(`/api/v1/sessions/${activeSessionId}/sets`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(setPayload);

      expect(res2.status).toBe(201);
      expect(res2.body.id).toBe(loggedSetId);
    });

    it('retrieves session detail with all active sets', async () => {
      const res = await request(app)
        .get(`/api/v1/sessions/${activeSessionId}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(activeSessionId);
      expect(res.body.sets).toBeInstanceOf(Array);
      expect(res.body.sets.length).toBe(1);
      expect(res.body.sets[0].id).toBe(loggedSetId);
    });

    it('updates set weight and reps via PATCH', async () => {
      const patchRes = await request(app)
        .patch(`/api/v1/sessions/${activeSessionId}/sets/${loggedSetId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          reps: 12,
          weightKg: 26.0,
          rpe: 8.5,
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.reps).toBe(12);
      expect(patchRes.body.weightKg).toBe(26.0);
      expect(patchRes.body.rpe).toBe(8.5);
    });

    it('soft-deletes set (tombstone) via DELETE', async () => {
      const delRes = await request(app)
        .delete(`/api/v1/sessions/${activeSessionId}/sets/${loggedSetId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA);

      expect(delRes.status).toBe(204);

      // Verifies set is omitted from active session detail
      const getRes = await request(app)
        .get(`/api/v1/sessions/${activeSessionId}`)
        .set('Cookie', cookieA);

      expect(getRes.status).toBe(200);
      expect(getRes.body.sets.length).toBe(0);
    });
  });

  describe('Session Finish & Note Encryption', () => {
    it('finishes session with perceived effort and encrypted notes', async () => {
      const finishPayload = {
        finishedAt: new Date().toISOString(),
        perceivedEffort: 7,
        notes: 'Great pump, mild left shoulder tension on last set.',
      };

      const finishRes = await request(app)
        .post(`/api/v1/sessions/${activeSessionId}/finish`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(finishPayload);

      expect(finishRes.status).toBe(200);
      expect(finishRes.body.status).toBe('finished');
      expect(finishRes.body.perceivedEffort).toBe(7);

      // Verify decrypted notes on session GET
      const getRes = await request(app)
        .get(`/api/v1/sessions/${activeSessionId}`)
        .set('Cookie', cookieA);

      expect(getRes.status).toBe(200);
      expect(getRes.body.notes).toBe('Great pump, mild left shoulder tension on last set.');
    });
  });

  describe('Multi-Tenant Isolation (SECURITY S-10, S-11)', () => {
    it('User B cannot view or log sets to User A session (returns 404)', async () => {
      const getRes = await request(app)
        .get(`/api/v1/sessions/${activeSessionId}`)
        .set('Cookie', cookieB);
      expect(getRes.status).toBe(404);

      const setRes = await request(app)
        .post(`/api/v1/sessions/${activeSessionId}/sets`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({
          clientId: crypto.randomUUID(),
          exerciseId: benchExercise.id,
          setIndex: 0,
          reps: 10,
        });
      expect(setRes.status).toBe(404);
    });
  });
});
