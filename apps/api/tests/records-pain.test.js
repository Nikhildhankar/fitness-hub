import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Records & Pain Button API (WORK-08, WORK-09)', () => {
  let client;
  let userA;
  let cookieA;
  let csrfA;
  let pressExercise;
  let sessionId;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('RecTestPass123!');
    const runId = Date.now();

    await client.query(`DELETE FROM users WHERE email LIKE 'rec_test_user_%'`);

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`rec_test_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Consent
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, granted, version)
       VALUES ($1, 'health_data', true, 1)`,
      [userA.id]
    );

    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    // Fetch or seed overhead press exercise
    const exRes = await client.query(
      `SELECT id, slug FROM exercises WHERE slug = 'overhead-press'`
    );
    if (exRes.rows.length > 0) {
      pressExercise = exRes.rows[0];
    } else {
      const ins = await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, steps, mistakes, cues, is_loaded, status, version
        ) VALUES (
          'overhead-press', 'Overhead Press', 2, '{"barbell"}', '{"gym"}', 'push',
          '{"shoulders"}', '["Step 1"]', '["Mistake 1"]', '["Cue 1"]',
          true, 'published', 1
        ) RETURNING id, slug`
      );
      pressExercise = ins.rows[0];
    }

    // Start a workout session
    const sessRes = await request(app)
      .post('/api/v1/sessions')
      .set('Cookie', cookieA)
      .set('x-csrf-token', csrfA)
      .send({
        clientId: crypto.randomUUID(),
        startedAt: new Date().toISOString(),
        localDate: '2026-10-26',
      });
    sessionId = sessRes.body.id;
  });

  afterAll(async () => {
    if (client) {
      if (userA) {
        await client.query(`DELETE FROM users WHERE id = $1`, [userA.id]);
      }
      client.release();
    }
  });

  describe('One-Tap Pain Button Workflow (WORK-09)', () => {
    it('pauses session immediately, performs triage, and stores encrypted pain event', async () => {
      const painPayload = {
        clientId: crypto.randomUUID(),
        kind: 'pain_button',
        pain: 8,
        region: 'shoulder_l',
        sensation: ['sharp'],
        exerciseId: pressExercise.id,
        note: 'Sharp pinch in anterior delt during lock-out.',
      };

      const res = await request(app)
        .post(`/api/v1/sessions/${sessionId}/pain`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(painPayload);

      expect(res.status).toBe(200);
      expect(res.body.guidance).toBe('see_clinician');
      expect(res.body.stored).toBe(true);
      expect(res.body.safetyEventId).toBeDefined();

      // Verify active session was paused immediately
      const sessCheck = await request(app)
        .get(`/api/v1/sessions/${sessionId}`)
        .set('Cookie', cookieA);

      expect(sessCheck.status).toBe(200);
      expect(sessCheck.body.status).toBe('paused');
    });

    it('returns modify guidance for moderate discomfort (4-6)', async () => {
      const painPayload = {
        clientId: crypto.randomUUID(),
        kind: 'pain_button',
        pain: 5,
        region: 'shoulder_r',
        sensation: ['aching'],
      };

      const res = await request(app)
        .post(`/api/v1/sessions/${sessionId}/pain`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(painPayload);

      expect(res.status).toBe(200);
      expect(res.body.guidance).toBe('modify');
    });
  });

  describe('Personal Records Computation & Consistency (WORK-08)', () => {
    it('detects new PRs upon session finish and updates records list', async () => {
      // Resume session and log sets:
      // Set 1: 50kg x 8 reps -> 50 * (1 + 8/30) = 63.33kg 1RM, 400 volume
      // Set 2: 60kg x 5 reps -> 60 * (1 + 5/30) = 70.00kg 1RM, 300 volume
      await request(app)
        .post(`/api/v1/sessions/${sessionId}/sets`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: crypto.randomUUID(),
          exerciseId: pressExercise.id,
          setIndex: 0,
          reps: 8,
          weightKg: 50.0,
        });

      await request(app)
        .post(`/api/v1/sessions/${sessionId}/sets`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: crypto.randomUUID(),
          exerciseId: pressExercise.id,
          setIndex: 1,
          reps: 5,
          weightKg: 60.0,
        });

      // Finish session
      const finishRes = await request(app)
        .post(`/api/v1/sessions/${sessionId}/finish`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          finishedAt: new Date().toISOString(),
          perceivedEffort: 8,
        });

      expect(finishRes.status).toBe(200);
      expect(finishRes.body.status).toBe('finished');
      expect(finishRes.body.newRecords).toBeInstanceOf(Array);
      expect(finishRes.body.newRecords.length).toBe(4);

      const recordTypes = finishRes.body.newRecords.map(r => r.type);
      expect(recordTypes).toContain('max_weight');
      expect(recordTypes).toContain('max_reps');
      expect(recordTypes).toContain('estimated_1rm');
      expect(recordTypes).toContain('max_volume');

      // Verify GET /api/v1/records
      const recsRes = await request(app)
        .get('/api/v1/records')
        .set('Cookie', cookieA);

      expect(recsRes.status).toBe(200);
      expect(recsRes.body.length).toBeGreaterThanOrEqual(1);

      const pressRec = recsRes.body.find(r => r.exerciseId === pressExercise.id);
      expect(pressRec).toBeDefined();
      expect(pressRec.weightKg).toBe(60);
      expect(pressRec.reps).toBe(8);
      expect(pressRec.estimated1RmKg).toBe(70);
      expect(pressRec.volumeKg).toBe(400);

      // Verify GET /api/v1/records/consistency
      const consRes = await request(app)
        .get('/api/v1/records/consistency')
        .set('Cookie', cookieA);

      expect(consRes.status).toBe(200);
      expect(consRes.body.weeks).toBeInstanceOf(Array);
      expect(consRes.body.streakWeeks).toBeGreaterThanOrEqual(1);
    });
  });
});
