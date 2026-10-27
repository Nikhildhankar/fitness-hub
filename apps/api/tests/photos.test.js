import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { putObjectBuffer } from '../src/media/s3.js';

describe('Progress Photos Pipeline & Comparison API (PROG-02, PROG-03, SECURITY S-52, S-21)', () => {
  let client;
  let user;
  let cookie;
  let csrf;
  let uploadedMediaId;
  let photoId;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('PhotosTestPass123!');
    const runId = Date.now();

    const res = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`photos_test_${runId}@test.local`, pwdHash, Buffer.from('mock_dob')]
    );
    user = res.rows[0];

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

  it('POST /api/v1/photos/upload-url returns 403 when photos consent is absent', async () => {
    const res = await request(app)
      .post('/api/v1/photos/upload-url')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        weekStart: '2026-10-12',
        angle: 'front',
        contentType: 'image/jpeg',
        bytes: 102400
      });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('grants photos consent in consent_ledger', async () => {
    const res = await request(app)
      .post('/api/v1/consents')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'photos',
        granted: true,
        version: '1.0'
      });

    expect([200, 201]).toContain(res.status);
    expect(res.body.granted).toBe(true);
  });

  it('POST /api/v1/photos/upload-url generates presigned upload ticket', async () => {
    const res = await request(app)
      .post('/api/v1/photos/upload-url')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        weekStart: '2026-10-12',
        angle: 'front',
        contentType: 'image/jpeg',
        bytes: 102400
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.uploadUrl).toBeDefined();
    expect(res.body.headers['Content-Type']).toBe('image/jpeg');
    expect(res.body.expiresAt).toBeDefined();

    uploadedMediaId = res.body.id;
  });

  it('uploads raw image with EXIF and calls POST /api/v1/photos/:id/complete', async () => {
    // Generate image buffer with dummy EXIF metadata
    const rawImage = await sharp({
      create: {
        width: 600,
        height: 800,
        channels: 3,
        background: { r: 50, g: 150, b: 200 }
      }
    })
      .withMetadata({
        exif: {
          IFD0: {
            Make: 'TestCameraMake',
            Model: 'TestCameraModel',
            ImageDescription: 'Private metadata'
          }
        }
      })
      .jpeg()
      .toBuffer();

    // Verify input buffer has EXIF
    const inputMeta = await sharp(rawImage).metadata();
    expect(inputMeta.exif).toBeDefined();

    // Store in mock/storage
    const objectKey = `photos/${user.id}/${uploadedMediaId}.jpeg`;
    await putObjectBuffer({
      objectKey,
      buffer: rawImage,
      contentType: 'image/jpeg'
    });

    // Call complete endpoint
    const res = await request(app)
      .post(`/api/v1/photos/${uploadedMediaId}/complete`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    expect(res.status).toBe(202);
    expect(res.body.status).toBe('ready');

    // Verify database row in progress_photos
    const dbRow = await client.query(
      `SELECT id, user_id, media_id, week_start::text AS week_start, angle
       FROM progress_photos
       WHERE user_id = $1 AND media_id = $2`,
      [user.id, uploadedMediaId]
    );

    expect(dbRow.rows.length).toBe(1);
    expect(dbRow.rows[0].week_start).toBe('2026-10-12');
    expect(dbRow.rows[0].angle).toBe('front');

    photoId = dbRow.rows[0].id;
  });

  it('GET /api/v1/photos/:id/url returns signed download URL valid <= 600s with private Cache-Control', async () => {
    const res = await request(app)
      .get(`/api/v1/photos/${photoId}/url`)
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.url).toBeDefined();
    expect(res.body.expiresAt).toBeDefined();

    // Verify header (SECURITY S-52, S-21)
    expect(res.headers['cache-control']).toBe('private, no-store');

    // Verify expiration is <= 10 minutes
    const expiresMs = new Date(res.body.expiresAt).getTime();
    const diffSeconds = (expiresMs - Date.now()) / 1000;
    expect(diffSeconds).toBeLessThanOrEqual(605);
    expect(diffSeconds).toBeGreaterThan(580);
  });

  it('GET /api/v1/photos lists photo references for week', async () => {
    const res = await request(app)
      .get('/api/v1/photos?weekStart=2026-10-12')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].angle).toBe('front');
    expect(res.body[0].weekStart).toBe('2026-10-12');
  });

  it('uploads a second week photo and tests GET /api/v1/compare', async () => {
    // Week B upload ticket
    const ticketRes = await request(app)
      .post('/api/v1/photos/upload-url')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({
        weekStart: '2026-10-19',
        angle: 'front',
        contentType: 'image/png',
        bytes: 50000
      });

    expect(ticketRes.status).toBe(201);
    const mediaIdB = ticketRes.body.id;

    // Put object in mock storage
    const rawPng = await sharp({
      create: {
        width: 400,
        height: 600,
        channels: 3,
        background: { r: 100, g: 200, b: 100 }
      }
    }).png().toBuffer();

    await putObjectBuffer({
      objectKey: `photos/${user.id}/${mediaIdB}.png`,
      buffer: rawPng,
      contentType: 'image/png'
    });

    // Complete upload
    await request(app)
      .post(`/api/v1/photos/${mediaIdB}/complete`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    // Call compare
    const compareRes = await request(app)
      .get('/api/v1/compare?weekA=2026-10-12&weekB=2026-10-19')
      .set('Cookie', cookie);

    expect(compareRes.status).toBe(200);
    expect(compareRes.body.a.weekStart).toBe('2026-10-12');
    expect(compareRes.body.b.weekStart).toBe('2026-10-19');
    expect(compareRes.body.a.photos.length).toBe(1);
    expect(compareRes.body.b.photos.length).toBe(1);
  });

  it('DELETE /api/v1/photos/:id hard-deletes photo immediately', async () => {
    const delRes = await request(app)
      .delete(`/api/v1/photos/${photoId}`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    expect(delRes.status).toBe(204);

    // Verify row removed from progress_photos
    const checkDb = await client.query(
      `SELECT id FROM progress_photos WHERE id = $1`,
      [photoId]
    );
    expect(checkDb.rows.length).toBe(0);
  });

  it('DELETE /api/v1/photos?all=true deletes remaining photos', async () => {
    const delAllRes = await request(app)
      .delete('/api/v1/photos?all=true')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    expect(delAllRes.status).toBe(204);

    const checkDb = await client.query(
      `SELECT id FROM progress_photos WHERE user_id = $1`,
      [user.id]
    );
    expect(checkDb.rows.length).toBe(0);
  });
});
