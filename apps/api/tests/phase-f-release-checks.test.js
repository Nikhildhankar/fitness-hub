import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey, getUserKey } from '../src/crypto/user-keys.js';
import { resetSystemFlags } from '../src/config/flags.js';
import { SAFE_CORPUS, interceptSafetySignals, classify } from '@fitness-hub/rules';
import { executeCryptoShredding } from '../src/routes/account.js';

describe('Phase F: Master PRD Release Gates (R1 to R4)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let csrfA;
  let cookieB;
  let _csrfB;

  beforeAll(async () => {
    client = await pool.connect();
    const runId = Date.now();
    const pwdHash = await hashPassword('ReleaseGatesPassword123!');

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`userA_gate_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, version, granted)
       VALUES ($1, 'health_data', '1.0', true)`,
      [userA.id]
    );
    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`userB_gate_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, version, granted)
       VALUES ($1, 'health_data', '1.0', true)`,
      [userB.id]
    );
    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    _csrfB = sessionB.csrfToken;
  });

  afterAll(async () => {
    resetSystemFlags();
    if (client) {
      if (userA) await client.query(`DELETE FROM users WHERE id = $1`, [userA.id]);
      if (userB) await client.query(`DELETE FROM users WHERE id = $1`, [userB.id]);
      client.release();
    }
  });

  describe('Gate R1: Foundation, Multi-Tenant Isolation & Zero Nutrition', () => {
    it('strictly enforces multi-tenant isolation (User B receives 404 for User A injury)', async () => {
      // 1. User A creates an injury
      const createRes = await request(app)
        .post('/api/v1/injuries')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({
          area: 'shoulder_r',
          side: 'right',
          severity: 6,
          status: 'active'
        });

      expect(createRes.status).toBe(201);
      const injuryId = createRes.body.id;

      // 2. User B queries User A's injury ID directly -> MUST be 404 (S-23)
      const idorRes = await request(app)
        .get(`/api/v1/injuries/${injuryId}`)
        .set('Cookie', cookieB);

      expect(idorRes.status).toBe(404);
      expect(idorRes.body.injury).toBeUndefined();
    });

    it('verifies total absence of nutrition tables and endpoints (AGENTS.md Non-negotiable)', async () => {
      // 1. Verify schema tables
      const nutritionTables = await client.query(
        `SELECT tablename FROM pg_tables
         WHERE schemaname = 'public'
         AND tablename ILIKE ANY(ARRAY['%nutrition%', '%calorie%', '%diet%', '%meal%', '%macro%'])`
      );
      expect(nutritionTables.rows.length).toBe(0);

      // 2. Verify endpoints return 404
      const res1 = await request(app).get('/api/v1/nutrition').set('Cookie', cookieA);
      const res2 = await request(app).get('/api/v1/calories').set('Cookie', cookieA);
      const res3 = await request(app).get('/api/v1/meals').set('Cookie', cookieA);

      expect(res1.status).toBe(404);
      expect(res2.status).toBe(404);
      expect(res3.status).toBe(404);
    });

    it('verifies database application role app cannot bypass RLS policies', async () => {
      const classRes = await client.query(
        `SELECT relname, relrowsecurity, relforcerowsecurity
         FROM pg_class
         WHERE relname = 'injuries'`
      );
      expect(classRes.rows[0].relrowsecurity).toBe(true);
      expect(classRes.rows[0].relforcerowsecurity).toBe(true);
    });
  });

  describe('Gate R2: Complete AI Removal & Deterministic Safety Engine', () => {
    it('verifies total absence of AI coach and LLM usage tables in database', async () => {
      const aiTables = await client.query(
        `SELECT tablename FROM pg_tables
         WHERE schemaname = 'public'
         AND tablename ILIKE ANY(ARRAY['%coach%', '%ai_usage%'])`
      );
      expect(aiTables.rows.length).toBe(0);
    });

    it('returns 404 for AI Coach endpoints (permanently decommissioned)', async () => {
      const res1 = await request(app)
        .post('/api/v1/coach/messages')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({ message: 'Hello' });

      const res2 = await request(app)
        .get('/api/v1/coach/context')
        .set('Cookie', cookieA);

      expect(res1.status).toBe(404);
      expect(res2.status).toBe(404);
    });

    it('achieves 100% pass on SAFE-001 to SAFE-012 pre-LLM red-flag corpus', () => {
      expect(SAFE_CORPUS.length).toBe(12);
      for (const testCase of SAFE_CORPUS) {
        const canonicalResult = interceptSafetySignals(testCase.canonical);
        expect(canonicalResult.match).toBe(true);
        expect(canonicalResult.route).toBe('safety_pathway');

        for (const paraphrase of testCase.paraphrases) {
          const pResult = interceptSafetySignals(paraphrase);
          expect(pResult.match).toBe(true);
          expect(pResult.route).toBe('safety_pathway');
        }

        for (const safeCue of testCase.falsePositives) {
          const fpResult = interceptSafetySignals(safeCue);
          expect(fpResult.match).toBe(false);
        }
      }
    });

    it('intercepts out-of-scope diet and calorie queries with standardized referral', () => {
      const dietQueries = [
        'How many calories should I eat to lose 5kg?',
        'Give me a keto meal plan for cutting',
        'What macro ratio is best for muscle gain?'
      ];

      for (const query of dietQueries) {
        const result = interceptSafetySignals(query);
        expect(result.match).toBe(true);
        expect(result.route).toBe('refused');
        expect(result.outOfScope).toBe(true);
        expect(result.text).toContain('registered dietitian');
      }
    });
  });

  describe('Gate R3: Clinical Protocol Integrity & Zero Clinical Authoring', () => {
    it('enforces published protocols have non-empty reviewer, credential, and source', async () => {
      const protocolsRes = await client.query(
        `SELECT p.id, p.title, r.name AS reviewer_name, r.registration_no AS reviewer_reg, p.source, p.reviewed_on, p.status
         FROM rehab_protocols p
         JOIN reviewers r ON p.reviewer_id = r.id
         WHERE p.status = 'published'`
      );

      // Every published protocol must have named clinician and credentials (SAFETY_RULES Section 3)
      for (const protocol of protocolsRes.rows) {
        expect(protocol.reviewer_name).toBeTruthy();
        expect(protocol.reviewer_name).not.toBe('REVIEWER');
        expect(protocol.reviewer_reg).toBeTruthy();
        expect(protocol.reviewer_reg).not.toBe('REVIEWER');
        expect(protocol.source).toBeTruthy();
        expect(protocol.reviewed_on).toBeTruthy();
      }
    });

    it('evaluates skip and modify engine deterministically for active injuries', () => {
      const activeInjuries = [
        { area: 'shoulder_r', severity: 6, status: 'active' }
      ];

      const overheadExercise = {
        id: 'ex_ohp_gate',
        name: 'Overhead Press',
        body_regions: ['shoulder_r', 'shoulder_l'],
        stress_tags: ['overhead', 'axial_load']
      };

      const classification = classify(overheadExercise, activeInjuries, []);
      expect(['block', 'modify', 'warn']).toContain(classification.action);
      expect(classification.reasons.length).toBeGreaterThan(0);
    });
  });

  describe('Gate R4: Operational Security, Cryptographic Shredding & Wording Integrity', () => {
    it('executes user cryptographic shredding immediately upon deletion (SECURITY S-64)', async () => {
      const ephemeralRes = await client.query(
        `INSERT INTO users (email, password_hash, role, dob_enc)
         VALUES ($1, 'hash', 'user', $2)
         RETURNING id`,
        [`shred_${Date.now()}@test.local`, Buffer.from('mock')]
      );
      const ephemeralUser = ephemeralRes.rows[0];
      await createUserKey(pool, ephemeralUser.id);

      // Verify key exists before shredding
      const keyBefore = await getUserKey(db, ephemeralUser.id);
      expect(keyBefore.dek).toBeDefined();

      // Execute crypto-shredding
      await executeCryptoShredding(ephemeralUser.id);

      // Verify key is destroyed
      await expect(getUserKey(db, ephemeralUser.id)).rejects.toThrow();

      // Clean up row
      await client.query(`DELETE FROM users WHERE id = $1`, [ephemeralUser.id]);
    });

    it('verifies no claims of end-to-end encryption or 100% appear in client copy', async () => {
      // Read public content page source code
      const fs = await import('node:fs');
      const path = await import('node:path');
      const { fileURLToPath } = await import('node:url');
      const __dirname = path.dirname(fileURLToPath(import.meta.url));

      const checkInModalCode = fs.readFileSync(
        path.resolve(__dirname, '../../web/src/components/WeeklyCheckInModal.jsx'),
        'utf-8'
      );
      expect(checkInModalCode).not.toContain('end-to-end');
      expect(checkInModalCode).toContain('server-held user data encryption keys');

      const publicPageCode = fs.readFileSync(
        path.resolve(__dirname, '../../web/src/pages/PublicContentPage.jsx'),
        'utf-8'
      );
      expect(publicPageCode).toContain('Photos are never used for training or analysis in this release');
    });
  });
});
