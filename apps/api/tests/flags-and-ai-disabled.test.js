import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { hashPassword } from '../src/auth/password.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { COOKIE_NAME } from '../src/middleware/auth.js';

describe('Phase 3: Flags and AI Removal API Tests', () => {
  const userEmail = `flags_test_${Date.now()}@test.local`;
  const password = 'FlagsPassword123!';
  let userId;
  let sessionCookie;
  let csrfToken;

  beforeAll(async () => {
    await migrate();

    userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name, email_verified_at)
      VALUES (${userId}, ${userEmail}, ${passwordHash}, ${Buffer.from('dummy_dob')}, 'Flags User', now())
    `.execute(db);

    await createUserKey(db, userId);

    const loginRes = await request(app)
      .post('/api/v1/session/login')
      .send({ email: userEmail, password });

    csrfToken = loginRes.body.csrfToken;
    const cookies = loginRes.headers['set-cookie'];
    sessionCookie = cookies.find((c) => c.startsWith(`${COOKIE_NAME}=`)).split(';')[0];
  });

  afterAll(async () => {
    if (userId) {
      await sql`DELETE FROM users WHERE id = ${userId}`.execute(db);
    }
    await pool.end();
  });

  it('GET /api/v1/me/flags returns system flags with ai_coach=false', async () => {
    const res = await request(app)
      .get('/api/v1/me/flags')
      .set('Cookie', [sessionCookie]);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ai_coach', false);
    expect(res.body).toHaveProperty('daily_weight', false);
    expect(res.body).toHaveProperty('body_map', false);
    expect(res.body).toHaveProperty('red_flag', true);
  });

  it('POST /api/v1/coach/messages returns 404 when ai_coach flag is false', async () => {
    const res = await request(app)
      .post('/api/v1/coach/messages')
      .set('Cookie', [sessionCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ message: 'Hello AI' });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.message).toBe('The requested resource was not found');
  });

  it('GET /api/v1/coach/plans returns 404 when ai_coach flag is false', async () => {
    const res = await request(app)
      .get('/api/v1/coach/plans')
      .set('Cookie', [sessionCookie]);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
