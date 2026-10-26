import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Injury Log & Health Profile API (INJ-01, INJ-04, HLTH-01, HLTH-02, SECURITY S-10, S-11)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;
  let createdInjuryId;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('InjuryTestPass123!');

    const runId = Date.now();
    // Clean up any residual test users
    await client.query(`DELETE FROM users WHERE email LIKE 'injury_test_user_%'`);

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`injury_test_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`injury_test_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);

    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    csrfB = sessionB.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query(
          `DELETE FROM users WHERE id IN ($1, $2)`,
          [userA.id, userB.id]
        );
      }
      client.release();
    }
  });

  describe('Consent Enforcement Gate (SECURITY S-60, PRD W3)', () => {
    it('rejects access with 403 CONSENT_REQUIRED when health_data consent is missing', async () => {
      // User A initially has no health_data consent
      const res = await request(app)
        .get('/api/v1/injuries')
        .set('Cookie', cookieA);

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CONSENT_REQUIRED');
    });

    it('rejects health-profile access with 403 CONSENT_REQUIRED when health_data consent is missing', async () => {
      const res = await request(app)
        .get('/api/v1/health-profile')
        .set('Cookie', cookieA);

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CONSENT_REQUIRED');
    });

    it('allows access once health_data consent is granted in consent_ledger', async () => {
      await client.query(
        `INSERT INTO consent_ledger (user_id, type, granted, version)
         VALUES ($1, 'health_data', true, 1),
                ($2, 'health_data', true, 1)`,
        [userA.id, userB.id]
      );

      const res = await request(app)
        .get('/api/v1/injuries')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('Injury CRUD & Envelope Encryption (INJ-01, INJ-04)', () => {
    it('creates a new injury with envelope-encrypted diagnostic notes', async () => {
      const payload = {
        area: 'lower_back',
        side: 'na',
        onsetOn: '2026-05-10',
        cause: 'Heavy deadlift with lumbar flexion',
        severity: 7,
        diagnosis: 'L5-S1 disc bulge with radiating pain',
        clinicianConfirmed: true,
        notes: 'Advised by physio to avoid axial compression and heavy spinal flexion.',
        status: 'active',
      };

      const res = await request(app)
        .post('/api/v1/injuries')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.area).toBe('lower_back');
      expect(res.body.severity).toBe(7);
      expect(res.body.cause).toBe(payload.cause);
      expect(res.body.diagnosis).toBe(payload.diagnosis);
      expect(res.body.notes).toBe(payload.notes);
      expect(res.body.staleCheckInDue).toBe(false);

      createdInjuryId = res.body.id;

      // Verify envelope encryption in DB: plaintext MUST NOT appear in table columns
      const dbRowRes = await client.query(
        `SELECT cause_enc, diagnosis_enc, notes_enc FROM injuries WHERE id = $1`,
        [createdInjuryId]
      );
      const row = dbRowRes.rows[0];

      expect(Buffer.isBuffer(row.cause_enc)).toBe(true);
      expect(Buffer.isBuffer(row.diagnosis_enc)).toBe(true);
      expect(Buffer.isBuffer(row.notes_enc)).toBe(true);

      // Ciphertext must NOT contain raw substring
      expect(row.cause_enc.toString('utf-8')).not.toContain('Heavy deadlift');
      expect(row.diagnosis_enc.toString('utf-8')).not.toContain('L5-S1');
      expect(row.notes_enc.toString('utf-8')).not.toContain('Advised by physio');
    });

    it('retrieves injury detail and decrypted audit timeline', async () => {
      const res = await request(app)
        .get(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.injury.id).toBe(createdInjuryId);
      expect(res.body.injury.diagnosis).toContain('L5-S1');
      expect(res.body.updates.length).toBeGreaterThanOrEqual(1);
      expect(res.body.updates[0].severity).toBe(7);
      expect(res.body.updates[0].note).toContain('Advised by physio');
    });

    it('patches an injury, touches last_reviewed_at, and logs an audit update', async () => {
      const patchPayload = {
        severity: 5,
        status: 'recovering',
        notes: 'Pain reduced significantly after 2 weeks of core activation and walking.',
      };

      const res = await request(app)
        .patch(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(patchPayload);

      expect(res.status).toBe(200);
      expect(res.body.severity).toBe(5);
      expect(res.body.status).toBe('recovering');
      expect(res.body.notes).toBe(patchPayload.notes);

      // Verify audit log has 2 entries now
      const detailRes = await request(app)
        .get(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieA);

      expect(detailRes.body.updates.length).toBe(2);
      expect(detailRes.body.updates[0].severity).toBe(5);
      expect(detailRes.body.updates[0].note).toBe(patchPayload.notes);
    });

    it('adds an explicit progress update via POST /api/v1/injuries/:id/updates', async () => {
      const updatePayload = {
        severity: 3,
        status: 'recovering',
        note: 'Physiotherapist approved beginning light hinge variations.',
      };

      const res = await request(app)
        .post(`/api/v1/injuries/${createdInjuryId}/updates`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(updatePayload);

      expect(res.status).toBe(201);
      expect(res.body.severity).toBe(3);
      expect(res.body.note).toBe(updatePayload.note);

      // Verify parent injury severity updated
      const detailRes = await request(app)
        .get(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieA);

      expect(detailRes.body.injury.severity).toBe(3);
      expect(detailRes.body.updates.length).toBe(3);
    });
  });

  describe('4-Week Stale Review Check (PRD 5.1, INJ-01)', () => {
    it('flags staleCheckInDue: true when last_reviewed_at is older than 28 days', async () => {
      // Set last_reviewed_at to 35 days ago
      const thirtyFiveDaysAgo = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
      await client.query(
        `UPDATE injuries SET last_reviewed_at = $1 WHERE id = $2`,
        [thirtyFiveDaysAgo, createdInjuryId]
      );

      const res = await request(app)
        .get('/api/v1/injuries')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      const injury = res.body.find(i => i.id === createdInjuryId);
      expect(injury).toBeDefined();
      expect(injury.staleCheckInDue).toBe(true);
    });

    it('resets staleCheckInDue: false when user reviews or patches the injury', async () => {
      const res = await request(app)
        .patch(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({ severity: 2 });

      expect(res.status).toBe(200);
      expect(res.body.staleCheckInDue).toBe(false);
    });

    it('never flags resolved injuries as staleCheckInDue', async () => {
      // Resolve the injury and set last_reviewed_at to 40 days ago
      const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
      await client.query(
        `UPDATE injuries SET status = 'resolved', last_reviewed_at = $1 WHERE id = $2`,
        [fortyDaysAgo, createdInjuryId]
      );

      const res = await request(app)
        .get('/api/v1/injuries')
        .set('Cookie', cookieA);

      const injury = res.body.find(i => i.id === createdInjuryId);
      expect(injury.status).toBe('resolved');
      expect(injury.staleCheckInDue).toBe(false);
    });
  });

  describe('Exercise Effects Endpoint (INJ-01, INJ-03)', () => {
    it('evaluates rules engine against library exercises for the injury', async () => {
      // Reactivate injury with high severity
      await client.query(
        `UPDATE injuries SET status = 'active', severity = 8 WHERE id = $1`,
        [createdInjuryId]
      );

      const res = await request(app)
        .get(`/api/v1/injuries/${createdInjuryId}/exercise-effects`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);

      // Back squat or RDL loading lower back with severity 8 should have conservative default or rule action
      if (res.body.items.length > 0) {
        const first = res.body.items[0];
        expect(first.exercise).toBeDefined();
        expect(first.effect).toBeDefined();
        expect(['allow', 'warn', 'modify', 'block']).toContain(first.effect.action);
      }
    });
  });

  describe('Health Profile API (HLTH-01, HLTH-02)', () => {
    it('returns empty lists for fresh health profile', async () => {
      const res = await request(app)
        .get('/api/v1/health-profile')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.conditions).toEqual([]);
      expect(res.body.surgeries).toEqual([]);
    });

    it('stores and decrypts health profile conditions and surgeries', async () => {
      const payload = {
        conditions: [
          { name: 'Asthma (exercise-induced)', confirmedByClinician: true },
          { name: 'Mild hypertension', confirmedByClinician: false },
        ],
        surgeries: [
          { name: 'Right ACL reconstruction', year: 2021 },
        ],
      };

      const putRes = await request(app)
        .put('/api/v1/health-profile')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send(payload);

      expect(putRes.status).toBe(200);
      expect(putRes.body.conditions).toHaveLength(2);
      expect(putRes.body.surgeries).toHaveLength(1);

      // Verify envelope encryption in DB: conditions_enc & surgeries_enc
      const dbRes = await client.query(
        `SELECT conditions_enc, surgeries_enc FROM health_profile WHERE user_id = $1`,
        [userA.id]
      );
      expect(dbRes.rows.length).toBe(1);
      expect(Buffer.isBuffer(dbRes.rows[0].conditions_enc)).toBe(true);
      expect(Buffer.isBuffer(dbRes.rows[0].surgeries_enc)).toBe(true);
      expect(dbRes.rows[0].conditions_enc.toString('utf-8')).not.toContain('Asthma');

      // Round-trip get
      const getRes = await request(app)
        .get('/api/v1/health-profile')
        .set('Cookie', cookieA);

      expect(getRes.status).toBe(200);
      expect(getRes.body.conditions[0].name).toBe('Asthma (exercise-induced)');
      expect(getRes.body.surgeries[0].name).toBe('Right ACL reconstruction');
    });
  });

  describe('Multi-Tenant Isolation (SECURITY S-10, S-11)', () => {
    it('User B cannot view or modify User A injury (returns 404)', async () => {
      // User B attempts to GET User A's injury
      const getRes = await request(app)
        .get(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieB);

      expect(getRes.status).toBe(404);
      expect(getRes.body.code).toBe('NOT_FOUND');

      // User B attempts to PATCH User A's injury
      const patchRes = await request(app)
        .patch(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({ severity: 1 });

      expect(patchRes.status).toBe(404);
      expect(patchRes.body.code).toBe('NOT_FOUND');

      // User B attempts to DELETE User A's injury
      const delRes = await request(app)
        .delete(`/api/v1/injuries/${createdInjuryId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB);

      expect(delRes.status).toBe(404);
      expect(delRes.body.code).toBe('NOT_FOUND');
    });

    it('User B cannot view User A health profile (gets their own empty profile)', async () => {
      const res = await request(app)
        .get('/api/v1/health-profile')
        .set('Cookie', cookieB);

      expect(res.status).toBe(200);
      expect(res.body.conditions).toEqual([]);
      expect(res.body.surgeries).toEqual([]);
    });
  });
});
