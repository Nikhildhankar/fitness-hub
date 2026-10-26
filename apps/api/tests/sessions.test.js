import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { hashPassword } from '../src/auth/password.js';
import { COOKIE_NAME } from '../src/middleware/auth.js';

describe('Server-Side Sessions & CSRF Protection (PLAT-01, PLAT-02, SECURITY S-12, S-17)', () => {
  const userEmail = `session_test_${Date.now()}@test.local`;
  const unverifiedEmail = `unverified_${Date.now()}@test.local`;
  const password = 'StrongPassword987!';
  let userId;
  let unverifiedUserId;
  let sessionCookie;
  let csrfToken;

  beforeAll(async () => {
    await migrate();

    userId = crypto.randomUUID();
    unverifiedUserId = crypto.randomUUID();

    const passwordHash = await hashPassword(password);

    // Verified user
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name, email_verified_at)
      VALUES (${userId}, ${userEmail}, ${passwordHash}, ${Buffer.from('dummy_dob')}, 'Session User', now())
    `.execute(db);

    // Unverified user
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name)
      VALUES (${unverifiedUserId}, ${unverifiedEmail}, ${passwordHash}, ${Buffer.from('dummy_dob')}, 'Unverified User')
    `.execute(db);
  });

  afterAll(async () => {
    if (userId && unverifiedUserId) {
      await sql`DELETE FROM users WHERE id IN (${userId}, ${unverifiedUserId})`.execute(db);
    }
    await pool.end();
  });

  it('rejects login with invalid password', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({ email: userEmail, password: 'WrongPassword123' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects login for unverified accounts', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({ email: unverifiedEmail, password });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_UNVERIFIED');
  });

  it('successfully logs in, sets HttpOnly session cookie, and returns csrfToken', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({ email: userEmail, password });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('AUTHENTICATED');
    expect(res.body.csrfToken).toBeDefined();
    expect(res.body.user.email).toBe(userEmail);

    csrfToken = res.body.csrfToken;

    // Verify Set-Cookie header
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const sessionCookieHeader = cookies.find((c) => c.startsWith(`${COOKIE_NAME}=`));
    expect(sessionCookieHeader).toBeDefined();
    expect(sessionCookieHeader).toContain('HttpOnly');
    expect(sessionCookieHeader).toContain('SameSite=Lax');

    sessionCookie = sessionCookieHeader.split(';')[0];
  });

  it('allows authenticated access to GET /api/v1/session/me using session cookie', async () => {
    const res = await request(app)
      .get('/api/v1/session/me')
      .set('Cookie', [sessionCookie]);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(userEmail);
  });

  it('rejects unauthenticated access to protected endpoints with 401', async () => {
    const res = await request(app).get('/api/v1/session/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('rejects state-changing requests missing X-CSRF-Token with 403', async () => {
    const res = await request(app)
      .post('/api/v1/session/logout')
      .set('Cookie', [sessionCookie]);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_MISSING');
  });

  it('rejects state-changing requests with invalid X-CSRF-Token with 403', async () => {
    const res = await request(app)
      .post('/api/v1/session/logout')
      .set('Cookie', [sessionCookie])
      .set('X-CSRF-Token', 'invalid_csrf_token_value_here');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_INVALID');
  });

  it('allows listing active sessions', async () => {
    const res = await request(app)
      .get('/api/v1/session/sessions')
      .set('Cookie', [sessionCookie]);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.sessions)).toBe(true);
    expect(res.body.sessions.length).toBeGreaterThanOrEqual(1);
    expect(res.body.sessions[0].is_current).toBe(true);
  });

  it('successfully logs out and clears cookie with valid X-CSRF-Token', async () => {
    const res = await request(app)
      .post('/api/v1/session/logout')
      .set('Cookie', [sessionCookie])
      .set('X-CSRF-Token', csrfToken);

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('LOGGED_OUT');

    // Confirm session is now revoked
    const afterLogout = await request(app)
      .get('/api/v1/session/me')
      .set('Cookie', [sessionCookie]);

    expect(afterLogout.status).toBe(401);
  });
});
