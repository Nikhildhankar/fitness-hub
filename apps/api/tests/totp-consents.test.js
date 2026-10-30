import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { hashPassword } from '../src/auth/password.js';
import { generateTotpCode } from '../src/auth/totp.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { COOKIE_NAME } from '../src/middleware/auth.js';

describe('TOTP 2FA & Append-Only Consent Ledger (PLAT-02, PLAT-03, SECURITY S-15, S-60)', () => {
  const userEmail = `totp_test_${Date.now()}@test.local`;
  const password = 'SecurePassword2FA!';
  let userId;
  let sessionCookie;
  let csrfToken;
  let totpSecret;
  let recoveryCodes;

  beforeAll(async () => {
    await migrate();

    userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    // 1. Insert user
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc, display_name, email_verified_at)
      VALUES (${userId}, ${userEmail}, ${passwordHash}, ${Buffer.from('dummy_dob')}, '2FA User', now())
    `.execute(db);

    // 2. Generate user DEK
    await createUserKey(db, userId);

    // 3. Login to establish session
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

  describe('RFC 6238 TOTP Two-Factor Authentication', () => {
    it('generates TOTP setup secret and otpauth URI', async () => {
      const res = await request(app)
        .post('/api/v1/totp/setup')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(200);
      expect(res.body.secret).toBeDefined();
      expect(res.body.uri).toContain('otpauth://totp/');

      totpSecret = res.body.secret;
    });

    it('rejects enabling TOTP with invalid code', async () => {
      const res = await request(app)
        .post('/api/v1/totp/enable')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ secret: totpSecret, code: '000000' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_TOTP_CODE');
    });

    it('enables TOTP with valid code and returns 10 single-use recovery codes', async () => {
      const validCode = generateTotpCode(totpSecret);

      const res = await request(app)
        .post('/api/v1/totp/enable')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ secret: totpSecret, code: validCode });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('TOTP_ENABLED');
      expect(Array.isArray(res.body.recoveryCodes)).toBe(true);
      expect(res.body.recoveryCodes.length).toBe(10);

      recoveryCodes = res.body.recoveryCodes;

      // Verify database flags and encrypted secret
      const user = (await sql`SELECT totp_enabled, totp_secret_enc FROM users WHERE id = ${userId}`.execute(db)).rows[0];
      expect(user.totp_enabled).toBe(true);
      expect(Buffer.isBuffer(user.totp_secret_enc)).toBe(true);
    });

    it('triggers TOTP challenge on subsequent login attempts', async () => {
      const res = await request(app)
        .post('/api/v1/session/login')
        .send({ email: userEmail, password });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('TOTP_REQUIRED');
      expect(res.body.userId).toBe(userId);
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('successfully completes login via valid TOTP code', async () => {
      const validCode = generateTotpCode(totpSecret);

      const res = await request(app)
        .post('/api/v1/totp/verify')
        .send({ userId, code: validCode });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('AUTHENTICATED');
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('successfully completes login via single-use recovery code and marks it used', async () => {
      const recoveryCode = recoveryCodes[0];

      // 1. Consume recovery code
      const res = await request(app)
        .post('/api/v1/totp/verify')
        .send({ userId, recoveryCode });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('AUTHENTICATED');

      // 2. Attempting to reuse same recovery code must fail
      const reuseRes = await request(app)
        .post('/api/v1/totp/verify')
        .send({ userId, recoveryCode });

      expect(reuseRes.status).toBe(401);
      expect(reuseRes.body.code).toBe('INVALID_RECOVERY_CODE');
    });

    it('disables 2FA with current password and valid TOTP code', async () => {
      const validCode = generateTotpCode(totpSecret);

      const res = await request(app)
        .post('/api/v1/totp/disable')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ password, code: validCode });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('TOTP_DISABLED');

      // Confirm user record updated
      const user = (await sql`SELECT totp_enabled, totp_secret_enc FROM users WHERE id = ${userId}`.execute(db)).rows[0];
      expect(user.totp_enabled).toBe(false);
      expect(user.totp_secret_enc).toBeNull();
    });
  });

  describe('Append-Only Consent Ledger', () => {
    it('returns default false for all consent types initially', async () => {
      const res = await request(app)
        .get('/api/v1/consents')
        .set('Cookie', [sessionCookie]);

      expect(res.status).toBe(200);
      expect(res.body.consents).toBeDefined();
      expect(res.body.consents.health_data).toBe(false);
      expect(res.body.consents.photos).toBe(false);
      expect(res.body.consents.reminders).toBe(false);
    });

    it('appends granted consent and immediately reflects update', async () => {
      // 1. Grant health_data consent
      const grantRes = await request(app)
        .post('/api/v1/consents')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ type: 'health_data', granted: true });

      expect(grantRes.status).toBe(200);
      expect(grantRes.body.code).toBe('CONSENT_RECORDED');

      // 2. Grant reminders consent
      await request(app)
        .post('/api/v1/consents')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ type: 'reminders', granted: true });

      // 3. Query back - must immediately reflect latest consents
      const queryRes = await request(app)
        .get('/api/v1/consents')
        .set('Cookie', [sessionCookie]);

      expect(queryRes.status).toBe(200);
      expect(queryRes.body.consents.health_data).toBe(true);
      expect(queryRes.body.consents.reminders).toBe(true);
      expect(queryRes.body.consents.photos).toBe(false);
    });

    it('appends revocation and immediately terminates consent on next request', async () => {
      // 1. Revoke health_data consent
      const revokeRes = await request(app)
        .post('/api/v1/consents')
        .set('Cookie', [sessionCookie])
        .set('X-CSRF-Token', csrfToken)
        .send({ type: 'health_data', granted: false });

      expect(revokeRes.status).toBe(200);

      // 2. Immediate next request must reflect false
      const queryRes = await request(app)
        .get('/api/v1/consents')
        .set('Cookie', [sessionCookie]);

      expect(queryRes.status).toBe(200);
      expect(queryRes.body.consents.health_data).toBe(false);
      expect(queryRes.body.consents.reminders).toBe(true);

      // 3. Verify in database that multiple rows exist (append-only history)
      const ledgerRows = await sql`
        SELECT type, granted, at
        FROM consent_ledger
        WHERE user_id = ${userId} AND type = 'health_data'
        ORDER BY at ASC
      `.execute(db);

      expect(ledgerRows.rows.length).toBe(2);
      expect(ledgerRows.rows[0].granted).toBe(true);
      expect(ledgerRows.rows[1].granted).toBe(false);
    });
  });
});
