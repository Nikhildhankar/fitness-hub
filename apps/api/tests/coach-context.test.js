import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { createSession } from '../src/auth/sessions.js';
import { hashPassword } from '../src/auth/password.js';
import { setSystemFlag, resetSystemFlags } from '../src/config/flags.js';

describe('Coach Context API (COACH-03, COACH-08, S-74)', () => {
  let client;
  let testUser;
  let authCookie;
  let csrfToken;

  beforeAll(async () => {
    setSystemFlag('ai_coach', true);
    client = await pool.connect();

    // Create test user
    const pwdHash = await hashPassword('CoachContextPass123!');
    const userRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc, goal, experience, max_sessions_per_week)
       VALUES ('coach_context_user@test.local', $1, 'user', $2, 'strength', 'intermediate', 4)
       RETURNING id, email`,
      [pwdHash, Buffer.from('mock_encrypted_dob_bytes')]
    );
    testUser = userRes.rows[0];

    const session = await createSession(db, testUser.id, { ip: '127.0.0.1' });
    authCookie = `session_id=${session.sessionToken}`;
    csrfToken = session.csrfToken;

    // Add active injury
    await client.query(
      `INSERT INTO injuries (user_id, area, severity, clinician_confirmed)
       VALUES ($1, 'shoulder_l', 3, true)`,
      [testUser.id]
    );
  });

  afterAll(async () => {
    resetSystemFlags();
    if (client && testUser) {
      await client.query('DELETE FROM users WHERE id = $1', [testUser.id]);
      client.release();
    }
  });

  it('rejects unauthenticated requests to GET /api/v1/coach/context with 401', async () => {
    const res = await request(app).get('/api/v1/coach/context');
    expect(res.status).toBe(401);
  });

  it('rejects requests without ai_coach consent with 403 CONSENT_REQUIRED', async () => {
    const res = await request(app).get('/api/v1/coach/context').set('Cookie', authCookie);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('grants ai_coach consent and returns CoachContext with preview and usage', async () => {
    // Grant master ai_coach consent
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, version, granted)
       VALUES ($1, 'ai_coach', '1.0', true)`,
      [testUser.id]
    );

    const res = await request(app).get('/api/v1/coach/context').set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.sources).toBeDefined();
    expect(res.body.sources.length).toBe(5);
    expect(res.body.preview).toBeDefined();
    expect(res.body.usageToday).toBeDefined();
    expect(res.body.usageToday.messages).toBe(0);
    expect(res.body.usageToday.limit).toBeGreaterThan(0);

    // Verify data minimization: no DOB or photos in preview (S-74)
    expect(res.body.preview.dob).toBeUndefined();
    expect(res.body.preview.photos).toBeUndefined();
    expect(res.body.preview.activeInjuries).toBeDefined();
    expect(res.body.preview.activeInjuries[0].area).toBe('shoulder_l');
  });

  it('toggles context sources via PUT /api/v1/coach/context and immediately updates preview', async () => {
    // Turn off injuries and health_profile
    const res = await request(app)
      .put('/api/v1/coach/context')
      .set('Cookie', authCookie)
      .set('x-csrf-token', csrfToken)
      .send({
        sources: [
          { type: 'injuries', enabled: false },
          { type: 'health_profile', enabled: false }
        ]
      });

    expect(res.status).toBe(200);
    const injuriesSource = res.body.sources.find((s) => s.type === 'injuries');
    expect(injuriesSource.enabled).toBe(false);

    // Verify preview immediately omits activeInjuries and healthProfile
    expect(res.body.preview.activeInjuries).toBeUndefined();
    expect(res.body.preview.healthProfile).toBeUndefined();

    // Verify subsequent GET also reflects disabled toggles
    const getRes = await request(app).get('/api/v1/coach/context').set('Cookie', authCookie);

    expect(getRes.status).toBe(200);
    expect(getRes.body.preview.activeInjuries).toBeUndefined();
  });
});
