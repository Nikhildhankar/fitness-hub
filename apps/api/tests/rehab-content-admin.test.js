import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { createSession } from '../src/auth/sessions.js';
import { hashPassword } from '../src/auth/password.js';
import { ingestExercises } from '../src/exercises/ingest.js';
import { checkContentReviewExpiry } from '../src/rehab/schema.js';
import { ingestRehabProtocols } from '../src/rehab/ingest.js';

describe('Clinical Content Admin API, Versioning & Ingest (REHAB-10, REHAB-13, S-12)', () => {
  let client;
  let adminUser, editorUser, reviewerUser, standardUser;
  let adminCookie, editorCookie, reviewerCookie, standardCookie;
  let adminCsrf, editorCsrf, reviewerCsrf;
  let sampleReviewerId;
  let sampleExerciseId;

  beforeAll(async () => {
    client = await pool.connect();
    await client.query(
      "DELETE FROM rehab_protocols WHERE slug IN ('test-wrist-tendon-draft', 'old-expired-protocol')"
    );

    // Ensure sample published exercise exists
    await ingestExercises();
    const exRes = await client.query(`SELECT id FROM exercises WHERE status = 'published' LIMIT 1`);
    sampleExerciseId = exRes.rows[0].id;

    // Create test users with distinct roles
    const pwdHash = await hashPassword('AdminPass123!');

    // 1. Admin
    const adminRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('rehab_admin@test.local', $1, 'admin', $2)
       RETURNING id, email, role`,
      [pwdHash, Buffer.from('mock_dob')]
    );
    adminUser = adminRes.rows[0];
    const adminSess = await createSession(db, adminUser.id, { ip: '127.0.0.1' });
    adminCookie = `session_id=${adminSess.sessionToken}`;
    adminCsrf = adminSess.csrfToken;

    // 2. Editor
    const editorRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('rehab_editor@test.local', $1, 'editor', $2)
       RETURNING id, email, role`,
      [pwdHash, Buffer.from('mock_dob')]
    );
    editorUser = editorRes.rows[0];
    const editorSess = await createSession(db, editorUser.id, { ip: '127.0.0.1' });
    editorCookie = `session_id=${editorSess.sessionToken}`;
    editorCsrf = editorSess.csrfToken;

    // 3. Reviewer
    const reviewerUserRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('rehab_reviewer@test.local', $1, 'reviewer', $2)
       RETURNING id, email, role`,
      [pwdHash, Buffer.from('mock_dob')]
    );
    reviewerUser = reviewerUserRes.rows[0];
    const reviewerSess = await createSession(db, reviewerUser.id, { ip: '127.0.0.1' });
    reviewerCookie = `session_id=${reviewerSess.sessionToken}`;
    reviewerCsrf = reviewerSess.csrfToken;

    // 4. Standard User
    const standardRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('rehab_standard@test.local', $1, 'user', $2)
       RETURNING id, email, role`,
      [pwdHash, Buffer.from('mock_dob')]
    );
    standardUser = standardRes.rows[0];
    const standardSess = await createSession(db, standardUser.id, { ip: '127.0.0.1' });
    standardCookie = `session_id=${standardSess.sessionToken}`;
    // standardCsrf not required for GET requests

    // Create an active reviewer in reviewers table
    const revRes = await client.query(
      `INSERT INTO reviewers (name, credential, registration_no, scope, active)
       VALUES ('Dr. Priya Nair', 'PT, DPT, OCS', 'PT-2022-998', '{"physiotherapy","orthopedics"}', true)
       RETURNING id`
    );
    sampleReviewerId = revRes.rows[0].id;
  });

  afterAll(async () => {
    if (client) {
      await client.query(
        "DELETE FROM rehab_protocols WHERE slug IN ('test-wrist-tendon-draft', 'old-expired-protocol')"
      );
      if (adminUser) await client.query('DELETE FROM users WHERE id = $1', [adminUser.id]);
      if (editorUser) await client.query('DELETE FROM users WHERE id = $1', [editorUser.id]);
      if (reviewerUser) await client.query('DELETE FROM users WHERE id = $1', [reviewerUser.id]);
      if (standardUser) await client.query('DELETE FROM users WHERE id = $1', [standardUser.id]);
      client.release();
    }
  });

  describe('RBAC & Route Authorization', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/admin/rehab-protocols');
      expect(res.status).toBe(401);
    });

    it('rejects standard users (role: user) with 403 FORBIDDEN', async () => {
      const res = await request(app)
        .get('/api/v1/admin/rehab-protocols')
        .set('Cookie', standardCookie);
      expect(res.status).toBe(403);
    });

    it('allows editor to list protocols', async () => {
      const res = await request(app)
        .get('/api/v1/admin/rehab-protocols')
        .set('Cookie', editorCookie);
      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
    });
  });

  describe('Draft Protocol Creation & Placeholder Guard (REHAB-10)', () => {
    let createdProtocolId;

    it('creates a draft protocol with placeholder content for clinical drafting', async () => {
      const draftPayload = {
        slug: 'test-wrist-tendon-draft',
        area: 'wrist_hand_r',
        title: 'REVIEWER: Wrist Extensor Tendinopathy Draft',
        audience: 'REVIEWER: Individuals with repetitive strain wrist extensor pain',
        exclusions: ['Acute scaphoid fracture', 'REVIEWER: other exclusion'],
        red_flags: ['Loss of radial pulse', 'REVIEWER: other urgent sign'],
        phases: [
          {
            position: 1,
            name: 'Phase 1 - Protect',
            goals: ['Symptom settlement'],
            frequency: 'Daily',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [
              { type: 'pain_max', value: 2 },
              { type: 'sessions_completed', value: 5 }
            ],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 3, reps: 10, rest_s: 60 },
                cues: ['Keep wrist neutral', 'REVIEWER: special cue'],
                stop_rules: ['Halt if sharp pain exceeds 3/10'],
                kind: 'rehab'
              }
            ]
          },
          {
            position: 2,
            name: 'Phase 2 - Mobilise',
            goals: ['Restoration of full flexion'],
            frequency: '3x/week',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [{ type: 'sessions_completed', value: 6 }],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 3, reps: 12, rest_s: 60 },
                cues: ['Smooth tempo'],
                stop_rules: ['Halt on tingling'],
                kind: 'rehab'
              }
            ]
          },
          {
            position: 3,
            name: 'Phase 3 - Strengthen',
            goals: ['Heavy grip tolerance'],
            frequency: '3x/week',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [{ type: 'sessions_completed', value: 8 }],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 4, reps: 8, rest_s: 90 },
                cues: ['Firm grip'],
                stop_rules: ['Stop if aching lingers over 1 hour'],
                kind: 'rehab'
              }
            ]
          }
        ]
      };

      const res = await request(app)
        .post('/api/v1/admin/rehab-protocols')
        .set('Cookie', editorCookie)
        .set('x-csrf-token', editorCsrf)
        .send({ body: draftPayload });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe('draft');
      expect(res.body.version).toBe(1);
      createdProtocolId = res.body.id;
    });

    it('submits draft protocol for review (draft -> in_review)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/rehab-protocols/${createdProtocolId}/submit`)
        .set('Cookie', editorCookie)
        .set('x-csrf-token', editorCsrf)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('in_review');
    });

    it('strictly refuses to publish protocol containing unresolved REVIEWER placeholders (REHAB-10)', async () => {
      const publishRes = await request(app)
        .post(`/api/v1/admin/rehab-protocols/${createdProtocolId}/publish`)
        .set('Cookie', reviewerCookie)
        .set('x-csrf-token', reviewerCsrf)
        .send({
          reviewerId: sampleReviewerId,
          source: 'BAPRAS Tendon Guidelines 2022',
          reviewedOn: '2026-09-01'
        });

      expect(publishRes.status).toBe(422);
      expect(publishRes.body.code).toBe('RULE_VIOLATION');
      expect(publishRes.body.message).toContain('REVIEWER');
    });

    it('updates protocol to resolve all placeholders and increments version', async () => {
      const cleanPayload = {
        slug: 'test-wrist-tendon-draft',
        area: 'wrist_hand_r',
        title: 'Wrist Extensor Tendinopathy Rehabilitation',
        audience:
          'Individuals with repetitive strain wrist extensor pain suitable for loaded isometric and eccentric progression',
        exclusions: ['Acute scaphoid fracture', 'Carpal tunnel syndrome with muscle atrophy'],
        red_flags: ['Loss of radial pulse', 'Rapid swelling with fever'],
        phases: [
          {
            position: 1,
            name: 'Phase 1 - Protect & Unload',
            goals: ['Symptom settlement', 'Isometric wrist loading'],
            frequency: 'Daily',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [
              { type: 'pain_max', value: 2 },
              { type: 'sessions_completed', value: 5 }
            ],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 3, reps: 10, rest_s: 60 },
                cues: ['Keep wrist neutral', 'Gentle squeeze on handle'],
                stop_rules: ['Halt if sharp pain exceeds 3/10'],
                kind: 'rehab'
              }
            ]
          },
          {
            position: 2,
            name: 'Phase 2 - Mobilise & Load',
            goals: ['Restoration of full flexion under load'],
            frequency: '3x/week',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [{ type: 'sessions_completed', value: 6 }],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 3, reps: 12, rest_s: 60 },
                cues: ['Smooth tempo'],
                stop_rules: ['Halt on tingling'],
                kind: 'rehab'
              }
            ]
          },
          {
            position: 3,
            name: 'Phase 3 - Strengthen & Return',
            goals: ['Full heavy grip tolerance'],
            frequency: '3x/week',
            stop_threshold: { pain_max: 3 },
            graduation_criteria: [{ type: 'sessions_completed', value: 8 }],
            exercises: [
              {
                exercise_id: sampleExerciseId,
                dose: { sets: 4, reps: 8, rest_s: 90 },
                cues: ['Firm grip'],
                stop_rules: ['Stop if aching lingers over 1 hour'],
                kind: 'rehab'
              }
            ]
          }
        ]
      };

      const patchRes = await request(app)
        .patch(`/api/v1/admin/rehab-protocols/${createdProtocolId}`)
        .set('Cookie', editorCookie)
        .set('x-csrf-token', editorCsrf)
        .send({ body: cleanPayload });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.version).toBe(2);
      expect(patchRes.body.body.title).toBe('Wrist Extensor Tendinopathy Rehabilitation');
    });

    it('successfully publishes protocol with valid reviewer, computing content_hash', async () => {
      const publishRes = await request(app)
        .post(`/api/v1/admin/rehab-protocols/${createdProtocolId}/publish`)
        .set('Cookie', reviewerCookie)
        .set('x-csrf-token', reviewerCsrf)
        .send({
          reviewerId: sampleReviewerId,
          source: 'BAPRAS Tendon Guidelines 2022',
          reviewedOn: '2026-09-01'
        });

      expect(publishRes.status).toBe(200);
      expect(publishRes.body.status).toBe('published');
      expect(publishRes.body.reviewer).toBeDefined();
      expect(publishRes.body.reviewer.name).toBe('Dr. Priya Nair');
      expect(publishRes.body.reviewedOn).toBe('2026-09-01');

      // Verify content_hash is saved in DB
      const dbRes = await client.query(
        'SELECT content_hash, version FROM rehab_protocols WHERE id = $1',
        [createdProtocolId]
      );
      expect(dbRes.rows[0].content_hash).not.toBeNull();
      expect(dbRes.rows[0].version).toBeGreaterThanOrEqual(2);
    });

    it('immediately unpublishes protocol on retire', async () => {
      const retireRes = await request(app)
        .post(`/api/v1/admin/rehab-protocols/${createdProtocolId}/retire`)
        .set('Cookie', reviewerCookie)
        .set('x-csrf-token', reviewerCsrf)
        .send({});

      expect(retireRes.status).toBe(200);
      expect(retireRes.body.status).toBe('retired');

      const dbRes = await client.query('SELECT status FROM rehab_protocols WHERE id = $1', [
        createdProtocolId
      ]);
      expect(dbRes.rows[0].status).toBe('retired');
    });
  });

  describe('Reviewer Management Endpoints', () => {
    it('creates a new clinical reviewer with scope', async () => {
      const res = await request(app)
        .post('/api/v1/admin/reviewers')
        .set('Cookie', adminCookie)
        .set('x-csrf-token', adminCsrf)
        .send({
          name: 'Dr. Arjun Mehta',
          credential: 'PT, DPT, SCS',
          registrationNo: 'PT-DELHI-4401',
          scope: ['sports', 'rehabilitation']
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Dr. Arjun Mehta');
      expect(res.body.active).toBe(true);
    });

    it('lists registered clinical reviewers', async () => {
      const res = await request(app).get('/api/v1/admin/reviewers').set('Cookie', editorCookie);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('24-Month Content Review Expiry Worker (REHAB-13, H9)', () => {
    it('automatically retires published content unreviewed after 24 months', async () => {
      // Insert protocol reviewed 26 months ago
      const expiredRes = await client.query(
        `INSERT INTO rehab_protocols (slug, area, title, audience, exclusions, red_flags, source, reviewer_id, reviewed_on, status, version)
         VALUES ('old-expired-protocol', 'lower_back', 'Old Expired Lumbar Protocol', 'General back pain', '[]', '[]', 'Old Guide 2024', $1, NOW() - INTERVAL '26 months', 'published', 1)
         RETURNING id`,
        [sampleReviewerId]
      );
      const expiredId = expiredRes.rows[0].id;

      // Run expiry service
      const expiredRows = await checkContentReviewExpiry(client);
      expect(expiredRows.some((r) => r.id === expiredId)).toBe(true);

      const checkDb = await client.query('SELECT status FROM rehab_protocols WHERE id = $1', [
        expiredId
      ]);
      expect(checkDb.rows[0].status).toBe('retired');
    });
  });

  describe('Seed Protocols Ingest (4 Launch Areas)', () => {
    it('ingests all 4 launch area protocols from content/protocols', async () => {
      const ingestResult = await ingestRehabProtocols();
      expect(ingestResult.total).toBe(4);
      expect(ingestResult.errors.length).toBe(0);

      // Verify all 4 are published in database
      const rows = await client.query(
        `SELECT slug, area, status, reviewed_on FROM rehab_protocols WHERE status = 'published'`
      );
      expect(rows.rows.length).toBeGreaterThanOrEqual(4);

      const slugs = rows.rows.map((r) => r.slug);
      expect(slugs).toContain('lower-back-core-progression');
      expect(slugs).toContain('knee-patellar-tendon-loading');
      expect(slugs).toContain('shoulder-rotator-cuff-stability');
      expect(slugs).toContain('ankle-sprain-inversion-proprioception');
    });
  });
});
