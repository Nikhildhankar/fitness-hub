import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Check-Ins, Readiness, Mindset Mode & Summary API (PROG-01, PROG-04, WORK-10)', () => {
  let client;
  let user;
  let cookie;
  let csrf;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('CheckInPass123!');
    const runId = Date.now();

    const res = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`checkin_test_${runId}@test.local`, pwdHash, Buffer.from('mock_dob')]
    );
    user = res.rows[0];
    await createUserKey(pool, user.id);

    const session = await createSession(db, user.id, { ip: '127.0.0.1' });
    cookie = `session_id=${session.sessionToken}`;
    csrf = session.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (user) {
        await client.query(`DELETE FROM users WHERE id = $1`, [user.id]);
      }
      client.release();
    }
  });

  it('GET /api/v1/checkins returns 403 when health_data consent is absent', async () => {
    const res = await request(app)
      .get('/api/v1/checkins')
      .set('Cookie', cookie);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('grants health_data consent in consent_ledger', async () => {
    const res = await request(app)
      .post('/api/v1/consents')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'health_data',
        granted: true,
        version: '1.0'
      });

    expect([200, 201]).toContain(res.status);
    expect(res.body.granted).toBe(true);
  });

  it('PUT /api/v1/checkins/:weekStart creates check-in with envelope encrypted fields', async () => {
    const weekStart = '2026-10-12';
    const res = await request(app)
      .put(`/api/v1/checkins/${weekStart}`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        weightKg: 78.5,
        measurements: {
          waistCm: 84.0,
          chestCm: 102.0,
          hipCm: 99.5
        },
        energy: 4,
        pain: 2,
        note: 'Feeling strong and recovered this week.'
      });

    expect(res.status).toBe(200);
    expect(res.body.weekStart).toBe(weekStart);
    expect(res.body.weightKg).toBe(78.5);
    expect(res.body.measurements.waistCm).toBe(84.0);
    expect(res.body.energy).toBe(4);
    expect(res.body.pain).toBe(2);
    expect(res.body.note).toBe('Feeling strong and recovered this week.');
    expect(Array.isArray(res.body.photos)).toBe(true);

    // Verify row is encrypted in database
    const dbRow = await client.query(
      `SELECT weight_kg_enc, measurements_enc, note_enc FROM check_ins WHERE user_id = $1 AND week_start = $2`,
      [user.id, weekStart]
    );
    expect(dbRow.rows.length).toBe(1);
    expect(Buffer.isBuffer(dbRow.rows[0].weight_kg_enc)).toBe(true);
    expect(Buffer.isBuffer(dbRow.rows[0].measurements_enc)).toBe(true);
    expect(Buffer.isBuffer(dbRow.rows[0].note_enc)).toBe(true);
  });

  it('GET /api/v1/checkins/:weekStart retrieves decrypted check-in', async () => {
    const res = await request(app)
      .get('/api/v1/checkins/2026-10-12')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.weightKg).toBe(78.5);
    expect(res.body.measurements.waistCm).toBe(84.0);
    expect(res.body.energy).toBe(4);
  });

  it('adds a second check-in and lists paginated check-ins', async () => {
    await request(app)
      .put('/api/v1/checkins/2026-10-19')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        weightKg: 77.8,
        measurements: { waistCm: 83.2 },
        energy: 5,
        pain: 1,
        note: 'Weight down, high energy.'
      });

    const res = await request(app)
      .get('/api/v1/checkins?limit=10')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(2);
    expect(res.body.items[0].weekStart).toBe('2026-10-19');
    expect(res.body.items[1].weekStart).toBe('2026-10-12');
  });

  it('PUT /api/v1/readiness evaluates and saves daily readiness', async () => {
    // High energy, high sleep, low soreness -> heavier
    const res1 = await request(app)
      .put('/api/v1/readiness')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        onDate: '2026-10-26',
        sleep: 5,
        soreness: 1,
        energy: 4
      });

    expect(res1.status).toBe(200);
    expect(res1.body.recommendation).toBe('heavier');

    // Poor sleep (1), severe soreness (4), low energy (2) -> lighter
    const res2 = await request(app)
      .put('/api/v1/readiness')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        onDate: '2026-10-27',
        sleep: 1,
        soreness: 4,
        energy: 2
      });

    expect(res2.status).toBe(200);
    expect(res2.body.recommendation).toBe('lighter');
  });

  it('GET /api/v1/progress/summary returns objective trend statements in standard mode', async () => {
    const res = await request(app)
      .get('/api/v1/progress/summary?weeks=8')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.dataSufficient).toBe(true);
    expect(res.body.weightAvg7d.length).toBe(2);
    expect(res.body.measurements.waist.length).toBe(2);
    expect(res.body.statements.some(s => s.includes('7-day average weight'))).toBe(true);
  });

  it('PATCH /api/v1/me toggles mindsetMode to true', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        mindsetMode: true
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.mindsetMode).toBe(true);

    const getRes = await request(app)
      .get('/api/v1/me')
      .set('Cookie', cookie);

    expect(getRes.status).toBe(200);
    expect(getRes.body.mindsetMode).toBe(true);
  });

  it('GET /api/v1/progress/summary conceals weight and measurements when mindsetMode is active', async () => {
    const res = await request(app)
      .get('/api/v1/progress/summary?weeks=8')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.weightAvg7d).toEqual([]);
    expect(res.body.measurements).toEqual({});
    expect(res.body.statements.some(s => s.includes('Mindset mode active'))).toBe(true);
  });
});
