import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';

describe('Reminders API with Quiet Hours & Consent Gate (PLAT-04)', () => {
  let client;
  let user;
  let cookie;
  let csrf;

  beforeAll(async () => {
    client = await pool.connect();
    const runId = Date.now();
    const pwdHash = await hashPassword('RemindersPass123!');

    const res = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`reminders_test_${runId}@test.local`, pwdHash, Buffer.from('mock_dob')]
    );
    user = res.rows[0];
    await createUserKey(pool, user.id);

    const session = await createSession(db, user.id, { ip: '127.0.0.1' });
    cookie = `session_id=${session.sessionToken}`;
    csrf = session.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (user) await client.query(`DELETE FROM users WHERE id = $1`, [user.id]);
      client.release();
    }
  });

  it('GET /api/v1/reminders returns 403 when reminders consent is absent', async () => {
    const res = await request(app)
      .get('/api/v1/reminders')
      .set('Cookie', cookie);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('grants reminders consent in consent_ledger', async () => {
    const res = await request(app)
      .post('/api/v1/consents')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'reminders',
        granted: true,
        version: '1.0'
      });

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/reminders returns empty list after consent granted', async () => {
    const res = await request(app)
      .get('/api/v1/reminders')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
  });

  it('PUT /api/v1/reminders rejects invalid time format', async () => {
    const res = await request(app)
      .put('/api/v1/reminders')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send([
        {
          kind: 'workout',
          enabled: true,
          atLocal: 'invalid-time',
          channel: 'email'
        }
      ]);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('PUT /api/v1/reminders sets valid reminder schedules with quiet hours and channel', async () => {
    const payload = [
      {
        kind: 'workout',
        enabled: true,
        weekdays: [1, 3, 5],
        atLocal: '08:00',
        quietStart: '22:00',
        quietEnd: '07:00',
        channel: 'email'
      },
      {
        kind: 'check_in',
        enabled: true,
        weekdays: [0],
        atLocal: '09:00',
        quietStart: '23:00',
        quietEnd: '06:00',
        channel: 'web_push'
      }
    ];

    const res = await request(app)
      .put('/api/v1/reminders')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);

    const workout = res.body.find((r) => r.kind === 'workout');
    expect(workout).toBeDefined();
    expect(workout.enabled).toBe(true);
    expect(workout.atLocal).toBe('08:00');
    expect(workout.quietStart).toBe('22:00');
    expect(workout.channel).toBe('email');

    const checkIn = res.body.find((r) => r.kind === 'check_in');
    expect(checkIn).toBeDefined();
    expect(checkIn.channel).toBe('web_push');
  });

  it('GET /api/v1/reminders persists and retrieves updated settings', async () => {
    const res = await request(app)
      .get('/api/v1/reminders')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
  });
});
