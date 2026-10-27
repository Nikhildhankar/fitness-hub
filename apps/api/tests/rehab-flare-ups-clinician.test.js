import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { ingestExercises } from '../src/exercises/ingest.js';
import { ingestRehabProtocols } from '../src/rehab/ingest.js';

describe('Flare-Up Triage, Suspected Triggers, Clinician Protocols & Return Ladder (REHAB-05, REHAB-07, REHAB-09, REHAB-11, REHAB-14)', () => {
  let client;
  let userA, userB;
  let cookieA, cookieB;
  let csrfA, csrfB;
  let injuryA, injuryB;
  let shoulderProtocol;
  let planA;

  beforeAll(async () => {
    client = await pool.connect();
    await ingestExercises();
    await ingestRehabProtocols(client);

    const protos = await client.query(
      `SELECT * FROM rehab_protocols WHERE status = 'published'`
    );
    shoulderProtocol = protos.rows.find(p => p.area === 'shoulder') || protos.rows[0];

    const pwdHash = await hashPassword('FlareUpClinicianPass123!');
    const runId = Date.now();

    // User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`rehab_flare_a_${runId}@test.local`, pwdHash, Buffer.from('dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`rehab_flare_b_${runId}@test.local`, pwdHash, Buffer.from('dob_b')]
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

    // Sessions & CSRF
    const sessA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    const sessB = await createSession(db, userB.id, { ip: '127.0.0.1' });

    cookieA = `session_id=${sessA.sessionToken}`;
    cookieB = `session_id=${sessB.sessionToken}`;
    csrfA = sessA.csrfToken;
    csrfB = sessB.csrfToken;

    // Injuries
    const injResA = await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'shoulder_r', 'active', '2026-08-01', 4)
       RETURNING id`,
      [userA.id]
    );
    injuryA = injResA.rows[0];

    const injResB = await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'knee_r', 'active', '2026-08-01', 3)
       RETURNING id`,
      [userB.id]
    );
    injuryB = injResB.rows[0];
    expect(injuryB.id).toBeDefined();

    // Enroll User A in shoulder protocol
    const enrollRes = await request(app)
      .post('/api/v1/rehab/plans')
      .set('Cookie', cookieA)
      .set('x-csrf-token', csrfA)
      .send({
        injuryId: injuryA.id,
        protocolId: shoulderProtocol.id,
      });
    expect(enrollRes.status).toBe(201);
    planA = enrollRes.body;
  });

  afterAll(async () => {
    if (client) {
      await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA?.id, userB?.id]);
      client.release();
    }
  });

  describe('One-Tap Flare-Up Triage & Trigger Recording (REHAB-05)', () => {
    it('steps phase back, halves volume, and records suspected triggers', async () => {
      // Advance to phase 2 first to test step back
      const phases = await client.query(
        `SELECT * FROM rehab_phases WHERE protocol_id = $1 ORDER BY position ASC`,
        [shoulderProtocol.id]
      );
      if (phases.rows.length > 1) {
        await client.query(
          `UPDATE user_rehab_plans SET current_phase_id = $1, state = 'phase_2' WHERE id = $2`,
          [phases.rows[1].id, planA.id]
        );
      }

      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planA.id}/flare-up`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          injuryId: injuryA.id,
          suspectedTriggers: ['load', 'sleep'],
          note: 'Pain flared up after overhead pressing on poor sleep',
        });

      expect(res.status).toBe(200);
      expect(res.body.volumeHalved).toBe(true);
      expect(res.body.guidance).toContain('Volume reduced by 50%');
      expect(res.body.careCriteria.length).toBeGreaterThan(0);
      expect(res.body.plan.state).toBe('phase_1');
      expect(res.body.stepBack.from).not.toBeNull();
      expect(res.body.stepBack.to).not.toBeNull();

      // Check DB table flare_ups
      const flareDb = await client.query(
        `SELECT * FROM flare_ups WHERE user_id = $1 AND rehab_plan_id = $2 ORDER BY at DESC LIMIT 1`,
        [userA.id, planA.id]
      );
      expect(flareDb.rows.length).toBe(1);
      expect(flareDb.rows[0].suspected_triggers).toEqual(expect.arrayContaining(['load', 'sleep']));
      expect(flareDb.rows[0].note_enc).not.toBeNull();
    });

    it('intercepts red flag symptoms in flare-up, sets needs_review, and logs safety_event (REHAB-07)', async () => {
      const res = await request(app)
        .post(`/api/v1/rehab/plans/${planA.id}/flare-up`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          injuryId: injuryA.id,
          suspectedTriggers: ['exercise'],
          note: 'Experienced numbness in groin and saddle anesthesia during lift',
        });

      expect(res.status).toBe(200);
      expect(res.body.redFlagTriggered).toBe(true);
      expect(res.body.plan.state).toBe('needs_review');
      expect(res.body.guidance).toContain('EMERGENCY WARNING');
      expect(res.body.guidance).toContain('112');

      // Verify safety_event table record
      const seRes = await client.query(
        `SELECT * FROM safety_event WHERE user_id = $1 AND source = 'rehab' ORDER BY at DESC LIMIT 1`,
        [userA.id]
      );
      expect(seRes.rows.length).toBe(1);
      expect(seRes.rows[0].route).toBe('safety_pathway');
      expect(seRes.rows[0].acknowledged_at).toBeNull();
    });

    it('returns trigger patterns and enoughData: true only after 3+ flare-ups', async () => {
      // Currently userA has 2 flare-ups logged from above tests
      const res1 = await request(app)
        .get('/api/v1/rehab/triggers')
        .set('Cookie', cookieA);

      expect(res1.status).toBe(200);
      expect(res1.body.flareUpCount).toBe(2);
      expect(res1.body.enoughData).toBe(false);

      // Add 3rd flare-up
      await client.query(
        `INSERT INTO flare_ups (user_id, injury_id, rehab_plan_id, suspected_triggers)
         VALUES ($1, $2, $3, $4)`,
        [userA.id, injuryA.id, planA.id, ['load', 'stress']]
      );

      const res2 = await request(app)
        .get('/api/v1/rehab/triggers')
        .set('Cookie', cookieA);

      expect(res2.status).toBe(200);
      expect(res2.body.flareUpCount).toBe(3);
      expect(res2.body.enoughData).toBe(true);
      expect(res2.body.patterns.length).toBeGreaterThan(0);
      expect(res2.body.patterns[0].trigger).toBeDefined();
      expect(res2.body.patterns[0].count).toBeGreaterThan(0);
    });
  });

  describe('Clinician-Entered Protocol Protection (REHAB-11)', () => {
    let clinicianPlan;

    it('saves user-entered clinician protocol with envelope encryption', async () => {
      const res = await request(app)
        .post('/api/v1/rehab/clinician-protocol')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          injuryId: injuryA.id,
          clinicianName: 'Dr. Jennifer Vance, PT, DPT',
          currentStage: 'Post-op Rotator Cuff Repair: Week 8',
          protocolText: 'Phase 2 Isometric External Rotation at 45° abduction, Scapular clocks, Pendulums. Strict restriction: No passive ER > 30° until Week 12.',
        });

      expect(res.status).toBe(201);
      expect(res.body.source).toBe('clinician');
      expect(res.body.state).toBe('phase_1');
      expect(res.body.clinicianProtocol.clinicianName).toBe('Dr. Jennifer Vance, PT, DPT');
      expect(res.body.clinicianProtocol.protocolText).toContain('Phase 2 Isometric External Rotation');
      expect(res.body.clinicianProtocol.inviolable).toBe(true);
      clinicianPlan = res.body;

      // Verify directly in DB that text is envelope-encrypted
      const dbRes = await client.query(
        `SELECT clinician_protocol_enc, clinician_name_enc FROM user_rehab_plans WHERE id = $1`,
        [clinicianPlan.id]
      );
      expect(dbRes.rows[0].clinician_protocol_enc).toBeInstanceOf(Buffer);
      expect(dbRes.rows[0].clinician_name_enc).toBeInstanceOf(Buffer);
    });

    it('rejects saving clinician protocol if injury belongs to another user (404 isolation)', async () => {
      const res = await request(app)
        .post('/api/v1/rehab/clinician-protocol')
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({
          injuryId: injuryA.id, // User A's injury
          protocolText: 'Unauthorized protocol attempt',
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });

    it('decrypts clinician protocol in GET /rehab/plans/:id and marks inviolable', async () => {
      const res = await request(app)
        .get(`/api/v1/rehab/plans/${clinicianPlan.id}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.source).toBe('clinician');
      expect(res.body.clinicianProtocol.clinicianName).toBe('Dr. Jennifer Vance, PT, DPT');
      expect(res.body.clinicianProtocol.protocolText).toContain('Pendulums');
      expect(res.body.clinicianProtocol.inviolable).toBe(true);
    });
  });

  describe('Return-to-Training Ladder (REHAB-14)', () => {
    let createdStage;

    it('creates return stage with encrypted criteria', async () => {
      const res = await request(app)
        .post('/api/v1/return-stages')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          rehabPlanId: planA.id,
          position: 1,
          name: 'Stage 1: Overhead Reach & Light Dumbbell Carry',
          enteredBy: 'clinician_via_user',
          criteria: [
            { type: 'rom', label: '160° pain-free shoulder flexion' },
            { type: 'strength', label: 'Farmer carry 15kg for 60s without hiking' },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Stage 1: Overhead Reach & Light Dumbbell Carry');
      expect(res.body.enteredBy).toBe('clinician_via_user');
      expect(res.body.criteria.length).toBe(2);
      expect(res.body.confirmedAt).toBeNull();
      createdStage = res.body;

      // Verify criteria is encrypted in DB
      const dbRes = await client.query(
        `SELECT criteria_enc FROM return_stages WHERE id = $1`,
        [createdStage.id]
      );
      expect(dbRes.rows[0].criteria_enc).toBeInstanceOf(Buffer);
    });

    it('lists return stages with decrypted criteria', async () => {
      const res = await request(app)
        .get(`/api/v1/return-stages?rehabPlanId=${planA.id}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0].criteria[0].label).toContain('160° pain-free');
    });

    it('confirms stage completion on explicit user action', async () => {
      const res = await request(app)
        .post(`/api/v1/return-stages/${createdStage.id}/confirm`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA);

      expect(res.status).toBe(200);
      expect(res.body.confirmedAt).not.toBeNull();
    });

    it('enforces multi-tenant isolation on return stages (User B 404)', async () => {
      const res = await request(app)
        .post(`/api/v1/return-stages/${createdStage.id}/confirm`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });
  });

  describe('Symptom Log & Care Pathways (REHAB-07, REHAB-09)', () => {
    it('returns symptom timeline with mandatory disclaimer and zero recovery percentage', async () => {
      const res = await request(app)
        .get('/api/v1/rehab/symptoms')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.timeline)).toBe(true);
      expect(res.body.disclaimer).toBe(
        'Tracking personal functional trends only. Does not constitute medical diagnosis or clinical recovery percentage.'
      );
      expect(res.body.recoveryPercentage).toBeUndefined();
    });

    it('identifies red flag care pathway when safety event is active', async () => {
      const res = await request(app)
        .get('/api/v1/rehab/care-pathways')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.pathway).toBe('red_flag');
      expect(res.body.redFlag).toBe(true);
      expect(res.body.urgentNotice).toBeDefined();
    });

    it('identifies condition-aware care pathway for active injuries without red flags', async () => {
      const res = await request(app)
        .get('/api/v1/rehab/care-pathways')
        .set('Cookie', cookieB); // User B has active injuryB, but no red flags

      expect(res.status).toBe(200);
      expect(res.body.pathway).toBe('condition_aware');
      expect(res.body.redFlag).toBe(false);
      expect(res.body.prehabRequired).toBe(true);
    });
  });
});
