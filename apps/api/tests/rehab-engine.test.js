import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { ingestExercises } from '../src/exercises/ingest.js';
import { ingestRehabProtocols } from '../src/rehab/ingest.js';

describe('Rehab State Machine, Graduation & Logging Engine (REHAB-01, REHAB-02, REHAB-08, Algorithm 5.2)', () => {
  let client;
  let userA, userB;
  let cookieA, cookieB;
  let csrfA, csrfB;
  let injuryA, injuryB;
  let lowerBackProtocol;
  let kneeProtocol;

  beforeAll(async () => {
    client = await pool.connect();
    await ingestExercises();
    await ingestRehabProtocols(client);

    // Retrieve published seed protocols
    const protos = await client.query(
      `SELECT * FROM rehab_protocols WHERE status = 'published'`
    );
    lowerBackProtocol = protos.rows.find(p => p.area === 'lower_back') || protos.rows[0];
    kneeProtocol = protos.rows.find(p => p.area === 'knee') || protos.rows[1];

    const pwdHash = await hashPassword('RehabEnginePass123!');
    const runId = Date.now();

    // User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`rehab_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`rehab_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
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

    // Sessions
    const sessA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessA.sessionToken}`;
    csrfA = sessA.csrfToken;

    const sessB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessB.sessionToken}`;
    csrfB = sessB.csrfToken;

    // Create injuries
    const injResA = await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'lower_back', 'active', '2026-08-01', 4)
       RETURNING id, area`,
      [userA.id]
    );
    injuryA = injResA.rows[0];

    const injResB = await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'knee_r', 'active', '2026-08-01', 3)
       RETURNING id, area`,
      [userB.id]
    );
    injuryB = injResB.rows[0];
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Published Catalog (REHAB-01)', () => {
    it('lists published rehab protocols', async () => {
      const res = await request(app)
        .get('/api/v1/rehab/programs')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(4);
      expect(res.body[0]).toHaveProperty('slug');
      expect(res.body[0]).toHaveProperty('reviewer');
      expect(res.body[0].reviewer).toHaveProperty('registrationNumber');
    });

    it('filters programs by body region', async () => {
      const res = await request(app)
        .get('/api/v1/rehab/programs?area=lower_back')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.every(p => p.area === 'lower_back')).toBe(true);
    });

    it('retrieves detailed protocol with phases, exercises, cues, and graduation criteria', async () => {
      const res = await request(app)
        .get(`/api/v1/rehab/programs/${lowerBackProtocol.id}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(lowerBackProtocol.id);
      expect(Array.isArray(res.body.phases)).toBe(true);
      expect(res.body.phases.length).toBeGreaterThanOrEqual(3);

      const phase1 = res.body.phases[0];
      expect(phase1.position).toBe(1);
      expect(phase1).toHaveProperty('stopThreshold');
      expect(Array.isArray(phase1.graduationCriteria)).toBe(true);
      expect(Array.isArray(phase1.items)).toBe(true);
      expect(phase1.items[0]).toHaveProperty('cues');
      expect(phase1.items[0]).toHaveProperty('dose');
    });
  });

  describe('Rehab Plan Enrollment (REHAB-02)', () => {
    it('rejects enrollment if injury belongs to another user (404 isolation)', async () => {
      const res = await request(app)
        .post('/api/v1/rehab/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          injuryId: injuryB.id, // User B's injury
          protocolId: lowerBackProtocol.id,
        });

      expect(res.status).toBe(404);
    });

    it('enrolls in an app protocol, initializing at phase_1', async () => {
      const res = await request(app)
        .post('/api/v1/rehab/plans')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          injuryId: injuryA.id,
          protocolId: lowerBackProtocol.id,
        });

      expect(res.status).toBe(201);
      expect(res.body.injuryId).toBe(injuryA.id);
      expect(res.body.source).toBe('app_protocol');
      expect(res.body.state).toBe('phase_1');
      expect(res.body.currentPhase.position).toBe(1);
      expect(res.body.phaseStartedOn).toBeDefined();
    });

    it('enrolls with a clinician-entered protocol (stored encrypted)', async () => {
      const res = await request(app)
        .post('/api/v1/rehab/plans')
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({
          injuryId: injuryB.id,
          clinicianProtocol: {
            clinicianName: 'Dr. Jane Smith, PT',
            protocolText: 'Phase 1: Isometric wall sits 3x30s. Avoid deep knee flexion > 90 deg.',
            currentStage: 'Stage 1 - Isometric loading',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.injuryId).toBe(injuryB.id);
      expect(res.body.source).toBe('clinician');
      expect(res.body.state).toBe('phase_1');
    });
  });

  describe('Daily Rehab Session & Logging (REHAB-02, REHAB-08)', () => {
    let planId;
    let sampleExerciseId;

    beforeAll(async () => {
      const listRes = await request(app)
        .get('/api/v1/rehab/plans')
        .set('Cookie', cookieA);
      planId = listRes.body[0].id;
    });

    it('returns today prescribed session items, stop threshold, and safety notice', async () => {
      const res = await request(app)
        .get(`/api/v1/rehab/plans/${planId}/today`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.planId).toBe(planId);
      expect(res.body.state).toBe('phase_1');
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.notice).toContain('Stop any movement immediately');
      expect(res.body.stopThreshold).toBeDefined();

      sampleExerciseId = res.body.items[0].exercise.id;
    });

    it('requires Idempotency-Key header on log', async () => {
      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/log`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          clientId: '77777777-7777-7777-7777-777777777771',
          onDate: '2026-09-01',
          completedItems: [{ exerciseId: sampleExerciseId, done: true }],
          painBefore: 2,
          painAfter: 1,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Idempotency-Key header is required');
    });

    it('logs a completed session and returns criteria progress', async () => {
      const idempotencyKey = '88888888-8888-8888-8888-888888888881';
      const payload = {
        clientId: '99999999-9999-9999-9999-999999999991',
        onDate: '2026-09-01',
        completedItems: [{ exerciseId: sampleExerciseId, done: true, note: 'Felt good' }],
        painBefore: 2,
        painAfter: 1,
        note: 'Completed all prescribed sets with smooth breathing.',
      };

      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/log`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.stepBack).toBe(false);
      expect(Array.isArray(res.body.criteriaProgress)).toBe(true);

      // Verify idempotent replay
      const replayRes = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/log`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload);

      expect(replayRes.status).toBe(200);
      expect(replayRes.body.id).toBe(res.body.id);
    });
  });

  describe('Graduation Gating and Manual Confirmation (REHAB-02, Algorithm 5.2)', () => {
    let planId;

    beforeAll(async () => {
      const listRes = await request(app)
        .get('/api/v1/rehab/plans')
        .set('Cookie', cookieA);
      planId = listRes.body[0].id;
    });

    it('strictly refuses to advance without userConfirms: true', async () => {
      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/advance`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({});

      expect(res.status).toBe(400);
    });

    it('refuses to advance when graduation criteria are not met', async () => {
      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/advance`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          userConfirms: true,
          rom_self_report: false,
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('CRITERIA_NOT_MET');
      expect(Array.isArray(res.body.criteriaStatus)).toBe(true);
    });

    it('advances to phase_2 when graduation criteria are satisfied and user confirms', async () => {
      // Mock graduation criteria satisfaction by logging required sessions and elapsed time
      const today = new Date();
      const pastDate = new Date(today.getTime() - 15 * 24 * 60 * 60 * 1000);
      const dateStr = `${pastDate.getFullYear()}-${String(pastDate.getMonth() + 1).padStart(2, '0')}-${String(pastDate.getDate()).padStart(2, '0')}`;

      await client.query(
        `UPDATE user_rehab_plans SET phase_started_on = $1 WHERE id = $2`,
        [dateStr, planId]
      );

      // Seed enough sessions in current phase
      const exRes = await client.query(`SELECT id FROM exercises LIMIT 1`);
      const exId = exRes.rows[0].id;
      for (let i = 2; i <= 6; i++) {
        const d = new Date(pastDate.getTime() + i * 24 * 60 * 60 * 1000);
        const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        await client.query(
          `INSERT INTO rehab_logs (user_id, client_id, rehab_plan_id, phase_id, on_date, completed_items, pain_before, pain_after)
           VALUES ($1, gen_random_uuid(), $2, (SELECT current_phase_id FROM user_rehab_plans WHERE id = $2), $3, $4, 1, 1)`,
          [userA.id, planId, ds, JSON.stringify([{ exerciseId: exId, done: true }])]
        );
      }

      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/advance`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          userConfirms: true,
          rom_self_report: true,
          strength_test_self_report: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.state).toBe('phase_2');
      expect(res.body.currentPhase.position).toBe(2);
    });
  });

  describe('Pain Escalation & Automatic Phase Step-Back (REHAB-02, REHAB-08, Algorithm 5.2)', () => {
    let planId;

    beforeAll(async () => {
      const listRes = await request(app)
        .get('/api/v1/rehab/plans')
        .set('Cookie', cookieA);
      planId = listRes.body[0].id;
    });

    it('automatically steps back one phase when pain exceeds threshold in 2 consecutive sessions', async () => {
      const exRes = await client.query(`SELECT id FROM exercises LIMIT 1`);
      const exId = exRes.rows[0].id;

      // Session 1: high pain (6/10 > stopThreshold 3/10)
      const res1 = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/log`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
        .send({
          clientId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
          onDate: '2026-11-01',
          completedItems: [{ exerciseId: exId, done: true }],
          painBefore: 4,
          painAfter: 6,
        });

      expect(res1.status).toBe(200);
      expect(res1.body.stepBack).toBe(false);

      // Session 2: high pain again (7/10 > stopThreshold 4/10) -> step back triggered!
      const res2 = await request(app)
        .post(`/api/v1/rehab/plans/${planId}/log`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .set('Idempotency-Key', 'cccccccc-cccc-cccc-cccc-cccccccccccc')
        .send({
          clientId: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
          onDate: '2026-11-02',
          completedItems: [{ exerciseId: exId, done: true }],
          painBefore: 5,
          painAfter: 7,
        });

      expect(res2.status).toBe(200);
      expect(res2.body.stepBack).toBe(true);
      expect(res2.body.message).toContain('Pain');

      // Verify plan stepped back from phase_2 to phase_1 in database
      const checkPlan = await request(app)
        .get(`/api/v1/rehab/plans/${planId}`)
        .set('Cookie', cookieA);

      expect(checkPlan.body.state).toBe('phase_1');
      expect(checkPlan.body.currentPhase.position).toBe(1);

      // Verify flare_ups record was inserted
      const flareUpRes = await client.query(
        `SELECT * FROM flare_ups WHERE rehab_plan_id = $1 ORDER BY at DESC LIMIT 1`,
        [planId]
      );
      expect(flareUpRes.rows.length).toBe(1);
      expect(flareUpRes.rows[0].step_back_to).toBe(checkPlan.body.currentPhase.id);
    });
  });
});
