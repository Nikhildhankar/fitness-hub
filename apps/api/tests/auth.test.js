import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { verifyPassword } from '../src/auth/password.js';

describe('Authentication & Zero-Enumeration Routes (PLAT-02, PLAT-03, SECURITY S-10, S-14)', () => {
  const testEmail = `auth_test_${Date.now()}@test.local`;
  const adultDob = '1995-05-20';
  const minorDob = new Date(Date.now() - 10 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10); // ~10 years old
  let verificationToken;
  let resetToken;

  beforeAll(async () => {
    await migrate();
  });

  afterAll(async () => {
    await sql`DELETE FROM users WHERE email LIKE 'auth_test_%'`.execute(db);
    await pool.end();
  });

  it('rejects registration for underage users (< 18) with code UNDERAGE', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: `minor_${Date.now()}@test.local`,
        password: 'ValidPassword123!',
        dob: minorDob
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UNDERAGE');
  });

  it('successfully registers an adult user (>= 18) and encrypts DOB', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testEmail,
        password: 'InitialPassword123!',
        dob: adultDob,
        displayName: 'Test Adult'
      });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe('REGISTERED');

    // Verify user in database
    const userQuery = await sql`
      SELECT id, email, password_hash, dob_enc, email_verified_at
      FROM users
      WHERE email = ${testEmail}
    `.execute(db);

    expect(userQuery.rows.length).toBe(1);
    const user = userQuery.rows[0];

    // Password must be Argon2id hash
    expect(user.password_hash).toMatch(/^\$argon2id\$/);

    // DOB must be encrypted bytea (not containing the raw string)
    expect(Buffer.isBuffer(user.dob_enc)).toBe(true);
    expect(user.dob_enc.toString('utf-8')).not.toContain(adultDob);

    // Find verification token in auth_tokens
    const tokenQuery = await sql`
      SELECT token_hash
      FROM auth_tokens
      WHERE user_id = ${user.id} AND purpose = 'verify_email'
    `.execute(db);

    expect(tokenQuery.rows.length).toBe(1);
  });

  it('returns 409 ACCOUNT_EXISTS on duplicate registration', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testEmail,
        password: 'DifferentPassword123!',
        dob: adultDob
      });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ACCOUNT_EXISTS');
  });

  it('allows immediate login without email verification barrier', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({
        email: testEmail,
        password: 'InitialPassword123!'
      });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('AUTHENTICATED');
    expect(res.body.user.email).toBe(testEmail);
  });

  it('returns 401 INVALID_CREDENTIALS when logging in with non-existent email (zero enumeration S-14)', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({
        email: `non_existent_${Date.now()}@test.local`,
        password: 'SomePassword123!'
      });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 401 INVALID_CREDENTIALS when password is wrong (zero enumeration S-14)', async () => {
    const res = await request(app)
      .post('/api/v1/session/login')
      .send({
        email: testEmail,
        password: 'WrongPassword999!'
      });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('provides CSRF pre-flight token on GET /api/v1/auth/csrf and supports POST /api/v1/auth/login', async () => {
    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    expect(csrfRes.status).toBe(200);
    expect(csrfRes.body.csrfToken).toBeDefined();
    expect(typeof csrfRes.body.csrfToken).toBe('string');
    expect(csrfRes.headers['set-cookie']).toBeDefined();

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: testEmail,
        password: 'InitialPassword123!'
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.code).toBe('AUTHENTICATED');
    expect(loginRes.body.user.email).toBe(testEmail);
  });

  it('verifies email with a valid single-use token', async () => {
    // Manually fetch token hash and generate a known token for testing
    const user = (await sql`SELECT id FROM users WHERE email = ${testEmail}`.execute(db)).rows[0];

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest();

    await sql`
      INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
      VALUES (${user.id}, 'verify_email', ${tokenHash}, now() + interval '1 hour')
    `.execute(db);

    verificationToken = rawToken;

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('VERIFIED');

    // Confirm email_verified_at is set
    const verifiedUser = (await sql`SELECT email_verified_at FROM users WHERE id = ${user.id}`.execute(db)).rows[0];
    expect(verifiedUser.email_verified_at).not.toBeNull();
  });

  it('rejects already used verification tokens', async () => {
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TOKEN_INVALID');
  });

  it('returns 200 on forgot-password for existing user (zero enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: testEmail });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('OK');
  });

  it('returns 200 on forgot-password for non-existing user (zero enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nonexistent_user_9999@test.local' });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('OK');
  });

  it('resets password using valid token and updates password hash', async () => {
    const user = (await sql`SELECT id FROM users WHERE email = ${testEmail}`.execute(db)).rows[0];

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest();

    await sql`
      INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
      VALUES (${user.id}, 'reset_password', ${tokenHash}, now() + interval '30 minutes')
    `.execute(db);

    resetToken = rawToken;
    const newPassword = 'BrandNewPassword999!';

    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        token: resetToken,
        newPassword
      });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('PASSWORD_RESET');

    // Verify database password hash was updated
    const updatedUser = (await sql`SELECT password_hash FROM users WHERE id = ${user.id}`.execute(db)).rows[0];
    const isNewValid = await verifyPassword(updatedUser.password_hash, newPassword);
    const isOldValid = await verifyPassword(updatedUser.password_hash, 'InitialPassword123!');

    expect(isNewValid).toBe(true);
    expect(isOldValid).toBe(false);
  });
});
