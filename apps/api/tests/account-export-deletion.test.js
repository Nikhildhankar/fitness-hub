import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { enableMemoryStorage } from '../src/media/s3.js';
import { executeCryptoShredding } from '../src/routes/account.js';

describe('Account Export, Deletion & Crypto-Shredding (PROG-05, S-63, S-64)', () => {
  let client;
  let userA;
  let cookieA;
  let csrfA;
  let userB;
  let cookieB;
  let _csrfB;
  let exportJobId;

  beforeAll(async () => {
    enableMemoryStorage(true);
    client = await pool.connect();
    const runId = Date.now();
    const pwdHash = await hashPassword('ExportPassword123!');

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`export_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);
    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`export_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);
    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    _csrfB = sessionB.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (userA) await client.query(`DELETE FROM users WHERE id = $1`, [userA.id]);
      if (userB) await client.query(`DELETE FROM users WHERE id = $1`, [userB.id]);
      client.release();
    }
  });

  it('POST /api/v1/me/export initiates full export and returns 202 Job', async () => {
    const res = await request(app)
      .post('/api/v1/me/export')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA);

    expect(res.status).toBe(202);
    expect(res.body.kind).toBe('export');
    expect(res.body.status).toBe('done');
    expect(res.body.id).toBeDefined();
    expect(res.body.downloadUrl).toBeDefined();
    expect(res.body.expiresAt).toBeDefined();
    exportJobId = res.body.id;
  });

  it('GET /api/v1/jobs/:id retrieves export status and signed download URL', async () => {
    const res = await request(app)
      .get(`/api/v1/jobs/${exportJobId}`)
      .set('Cookie', cookieA);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(exportJobId);
    expect(res.body.kind).toBe('export');
    expect(res.body.status).toBe('done');
    expect(res.body.downloadUrl).toContain('/api/v1/mock-s3-download/');
  });

  it('GET /api/v1/jobs/:id enforces user isolation (User B cannot see User A job)', async () => {
    const res = await request(app)
      .get(`/api/v1/jobs/${exportJobId}`)
      .set('Cookie', cookieB);

    expect(res.status).toBe(404);
  });

  it('POST /api/v1/me/export allows 2nd export but rejects 3rd with 429 RATE_LIMITED', async () => {
    // 2nd export should succeed
    const res2 = await request(app)
      .post('/api/v1/me/export')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA);
    expect(res2.status).toBe(202);

    // 3rd export should fail with 429
    const res3 = await request(app)
      .post('/api/v1/me/export')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA);
    expect(res3.status).toBe(429);
    expect(res3.body.code).toBe('RATE_LIMITED');
  });

  it('DELETE /api/v1/me rejects deletion request with invalid password', async () => {
    const res = await request(app)
      .delete('/api/v1/me')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA)
      .send({ password: 'WrongPassword999!' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('DELETE /api/v1/me schedules deletion with 7-day grace window', async () => {
    const res = await request(app)
      .delete('/api/v1/me')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA)
      .send({ password: 'ExportPassword123!' });

    expect(res.status).toBe(202);
    expect(res.body.deletionScheduledFor).toBeDefined();

    // Verify deletion_requested_at is populated in database
    const { rows } = await pool.query(
      `SELECT deletion_requested_at FROM users WHERE id = $1`,
      [userA.id]
    );
    expect(rows[0].deletion_requested_at).not.toBeNull();
  });

  it('POST /api/v1/me/deletion/cancel aborts scheduled deletion', async () => {
    const res = await request(app)
      .post('/api/v1/me/deletion/cancel')
      .set('Cookie', cookieA)
      .set('X-CSRF-Token', csrfA);

    expect(res.status).toBe(204);

    const { rows } = await pool.query(
      `SELECT deletion_requested_at FROM users WHERE id = $1`,
      [userA.id]
    );
    expect(rows[0].deletion_requested_at).toBeNull();
  });

  it('executeCryptoShredding destroys user DEK and marks account deleted (SECURITY S-64)', async () => {
    const result = await executeCryptoShredding(userA.id);
    expect(result.shredded).toBe(true);

    // Verify DEK has been destroyed in user_data_keys
    const { rows: keyRows } = await pool.query(
      `SELECT * FROM user_data_keys WHERE user_id = $1`,
      [userA.id]
    );
    expect(keyRows.length).toBe(0);

    // Verify user marked as deleted_at
    const { rows: userRows } = await pool.query(
      `SELECT deleted_at FROM users WHERE id = $1`,
      [userA.id]
    );
    expect(userRows[0].deleted_at).not.toBeNull();
  });
});
