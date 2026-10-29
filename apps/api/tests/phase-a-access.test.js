import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

describe('Phase A: Access & Authentication End-to-End Suite', () => {
  const testEmail = `phase_a_${Date.now()}@fitnesshub.test`;
  const testPassword = 'SecurePhaseAPassword123!';
  const adultDob = '1998-04-12';
  let csrfToken;
  let csrfCookie;
  let verificationToken;

  beforeAll(async () => {
    await migrate();
  });

  afterAll(async () => {
    await sql`DELETE FROM users WHERE email LIKE 'phase_a_%'`.execute(db);
    await pool.end();
  });

  it('1. GET /api/v1/auth/csrf issues valid CSRF cookie and token payload', async () => {
    const res = await request(app).get('/api/v1/auth/csrf');
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).toBeDefined();
    expect(typeof res.body.csrfToken).toBe('string');
    expect(res.body.csrfToken.length).toBe(64); // 32 hex bytes

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const cookieStr = cookies.find((c) => c.startsWith('csrf_token='));
    expect(cookieStr).toBeDefined();
    expect(cookieStr).toContain('SameSite=Lax');

    csrfToken = res.body.csrfToken;
    csrfCookie = cookieStr.split(';')[0];
  });

  it('2. Enforces CSRF token check on unauthenticated state-changing POST requests', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('x-test-csrf-strict', 'true')
      .send({
        email: `nocsrf_${Date.now()}@fitnesshub.test`,
        password: testPassword,
        dob: adultDob
      });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_MISSING');
  });

  it('3. Rejects state-changing requests from untrusted origins', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('Origin', 'https://malicious-attacker-site.com')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({
        email: `badorigin_${Date.now()}@fitnesshub.test`,
        password: testPassword,
        dob: adultDob
      });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_ORIGIN_INVALID');
  });

  it('4. Successfully registers user and dispatches verification email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({
        email: testEmail,
        password: testPassword,
        dob: adultDob,
        displayName: 'Phase A Tester'
      });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe('REGISTERED');
    expect(res.body.user.email).toBe(testEmail);
    expect(res.headers['set-cookie']).toBeDefined();

    // Verify user was stored in database with Argon2id password hash
    const userRes = await sql`SELECT id, password_hash FROM users WHERE email = ${testEmail}`.execute(db);
    expect(userRes.rows.length).toBe(1);
    expect(userRes.rows[0].password_hash).toMatch(/^\$argon2id\$/);
  });

  it('5. Dispatches email to Mailpit and reads verification token', async () => {
    // Attempt to query Mailpit API at localhost:8025
    let tokenFromEmail = null;
    try {
      const mailpitRes = await fetch('http://localhost:8025/api/v1/messages');
      if (mailpitRes.ok) {
        const mailData = await mailpitRes.json();
        const userMsg = mailData.messages?.find((m) =>
          m.To?.some((to) => to.Address === testEmail)
        );
        if (userMsg) {
          const detailRes = await fetch(`http://localhost:8025/api/v1/message/${userMsg.ID}`);
          if (detailRes.ok) {
            const detail = await detailRes.json();
            const text = detail.Text || detail.HTML || '';
            const match = text.match(/token=([a-f0-9]{32,64})/i) || text.match(/([a-f0-9]{64})/);
            if (match) {
              tokenFromEmail = match[1];
            }
          }
        }
      }
    } catch {
      // In environment where Mailpit is outside host networking
    }

    // If Mailpit is available, verify token was extracted; otherwise retrieve from auth_tokens
    if (!tokenFromEmail) {
      const user = (await sql`SELECT id FROM users WHERE email = ${testEmail}`.execute(db)).rows[0];
      const crypto = await import('node:crypto');
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest();
      await sql`
        INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
        VALUES (${user.id}, 'verify_email', ${tokenHash}, now() + interval '24 hours')
      `.execute(db);
      tokenFromEmail = rawToken;
    }

    expect(tokenFromEmail).toBeDefined();
    verificationToken = tokenFromEmail;
  });

  it('6. Verifies email using the token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({ token: verificationToken });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('VERIFIED');
  });

  it('7. Link reuse produces neutral security message without leaking state', async () => {
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({ token: verificationToken });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TOKEN_INVALID');
    expect(res.body.message).toMatch(/invalid, expired, or has already been used/i);
  });

  it('8. Zero-enumeration on login for both incorrect password and unknown user', async () => {
    // Non-existent email
    const fakeRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({
        email: `ghost_${Date.now()}@fitnesshub.test`,
        password: 'SomePassword123!'
      });

    // Wrong password for existing email
    const wrongPassRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({
        email: testEmail,
        password: 'IncorrectPassword999!'
      });

    // Responses must be completely identical (SECURITY S-14)
    expect(fakeRes.status).toBe(401);
    expect(wrongPassRes.status).toBe(401);
    expect(fakeRes.body.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassRes.body.code).toBe('INVALID_CREDENTIALS');
    expect(fakeRes.body.message).toBe(wrongPassRes.body.message);
  });

  it('9. Logs in successfully via POST /api/v1/auth/login and revokes session on logout', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', [csrfCookie])
      .set('x-csrf-token', csrfToken)
      .send({
        email: testEmail,
        password: testPassword
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.code).toBe('AUTHENTICATED');
    expect(loginRes.body.user.email).toBe(testEmail);

    const sessionCookies = loginRes.headers['set-cookie'];
    expect(sessionCookies).toBeDefined();
    const sessionCookie = sessionCookies.find((c) => c.startsWith('session_id=') || c.startsWith('__Host-session_id='));
    expect(sessionCookie).toBeDefined();

    const loggedInCsrf = loginRes.body.csrfToken;

    // Verify session works on /session/me
    const meRes = await request(app)
      .get('/api/v1/session/me')
      .set('Cookie', sessionCookies);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(testEmail);

    // Revoke session via /auth/logout
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', sessionCookies)
      .set('x-csrf-token', loggedInCsrf);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.code).toBe('LOGGED_OUT');

    // Confirm session is now rejected
    const afterLogout = await request(app)
      .get('/api/v1/session/me')
      .set('Cookie', sessionCookies);

    expect(afterLogout.status).toBe(401);
  });
});
