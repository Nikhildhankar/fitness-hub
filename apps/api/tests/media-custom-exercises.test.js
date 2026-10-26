import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { processAndSanitizeImage } from '../src/media/sharp.js';
import { putObjectBuffer } from '../src/media/s3.js';

describe('Media Pipeline & Custom Exercises (WORK-03, INJ-02, SECURITY Section 8)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;

  beforeAll(async () => {
    client = await pool.connect();

    const pwdHash = await hashPassword('MediaTestPass123!');

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('media_test_user_a@test.local', $1, 'user', $2)
       RETURNING id, email`,
      [pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('media_test_user_b@test.local', $1, 'user', $2)
       RETURNING id, email`,
      [pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];

    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    csrfB = sessionB.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query('DELETE FROM users WHERE id IN ($1, $2)', [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Sharp Image Sanitization & EXIF/GPS Stripping (SECURITY Section 8)', () => {
    it('completely strips EXIF and metadata from uploaded images', async () => {
      // 1. Generate an image containing dummy EXIF metadata
      const rawWithExif = await sharp({
        create: {
          width: 500,
          height: 400,
          channels: 3,
          background: { r: 200, g: 50, b: 50 }
        }
      })
        .withMetadata({
          exif: {
            IFD0: {
              Make: 'TestCameraVendor',
              Model: 'PrivateCameraModel',
              ImageDescription: 'Sensitive geolocation data'
            }
          }
        })
        .jpeg()
        .toBuffer();

      const inputMeta = await sharp(rawWithExif).metadata();
      expect(inputMeta.exif).toBeDefined();

      // 2. Process through our sanitization pipeline
      const result = await processAndSanitizeImage(rawWithExif);
      expect(result.sanitizedBuffer).toBeDefined();
      expect(result.format).toBe('webp');

      // 3. Inspect output metadata
      const outputMeta = await sharp(result.sanitizedBuffer).metadata();
      expect(outputMeta.exif).toBeUndefined(); // All EXIF stripped!

      // 4. Verify thumbnail generated with max dimension 320px
      const thumbMeta = await sharp(result.thumbBuffer).metadata();
      expect(thumbMeta.width).toBeLessThanOrEqual(320);
      expect(thumbMeta.height).toBeLessThanOrEqual(320);
    });

    it('rejects unsupported file formats or corrupt images', async () => {
      const corrupt = Buffer.from('this is not an image');
      await expect(processAndSanitizeImage(corrupt)).rejects.toThrow();
    });
  });

  describe('Media Upload Endpoints & Consent Gates', () => {
    it('rejects upload ticket when media_upload consent is not granted', async () => {
      const res = await request(app)
        .post('/api/v1/media/upload-url')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({
          kind: 'custom_image',
          contentType: 'image/jpeg',
          bytes: 102400
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CONSENT_REQUIRED');
    });

    it('grants upload ticket when media_upload consent is active', async () => {
      // Grant consent in consent_ledger
      await client.query(
        `INSERT INTO consent_ledger (user_id, type, version, granted, at)
         VALUES ($1, 'media_upload', 1, true, now())`,
        [userA.id]
      );

      const res = await request(app)
        .post('/api/v1/media/upload-url')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({
          kind: 'custom_image',
          contentType: 'image/jpeg',
          bytes: 102400
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.uploadUrl).toBeDefined();
      expect(res.body.headers['Content-Type']).toBe('image/jpeg');

      // Complete the upload
      const mediaId = res.body.id;
      const testImage = await sharp({
        create: { width: 100, height: 100, channels: 3, background: { r: 10, g: 20, b: 30 } }
      })
        .jpeg()
        .toBuffer();

      const objectKey = `custom/${userA.id}/${mediaId}.jpeg`;
      await putObjectBuffer({ objectKey, buffer: testImage, contentType: 'image/jpeg' });

      const completeRes = await request(app)
        .post(`/api/v1/media/${mediaId}/complete`)
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA);

      expect(completeRes.status).toBe(202);
      expect(completeRes.body.status).toBe('ready');

      // Check status via GET
      const statusRes = await request(app)
        .get(`/api/v1/media/${mediaId}`)
        .set('Cookie', cookieA);

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.status).toBe('ready');
    });
  });

  describe('Custom Exercises CRUD & Safety Isolation (WORK-03, PRD W3)', () => {
    let customExerciseId;
    const idempotencyKey = crypto.randomUUID();

    it('requires Idempotency-Key header on creation', async () => {
      const res = await request(app)
        .post('/api/v1/custom-exercises')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({
          name: 'My Special Bicep Curl'
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(res.body.message).toContain('Idempotency-Key');
    });

    it('creates custom exercise with immutable verified: false', async () => {
      const res = await request(app)
        .post('/api/v1/custom-exercises')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send({
          name: 'My Special Bicep Curl',
          equipment: ['dumbbell'],
          muscles: ['biceps'],
          movementPattern: 'pull',
          notes: 'Keep elbows pinned to sides.'
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('My Special Bicep Curl');
      expect(res.body.verified).toBe(false); // INVARIANT: always false
      customExerciseId = res.body.id;
    });

    it('supports idempotent replay: duplicate call returns cached response', async () => {
      const replay = await request(app)
        .post('/api/v1/custom-exercises')
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .set('Idempotency-Key', idempotencyKey)
        .send({
          name: 'My Special Bicep Curl'
        });

      expect(replay.status).toBe(201);
      expect(replay.body.id).toBe(customExerciseId);
    });

    it('lists custom exercises for authenticated user', async () => {
      const res = await request(app)
        .get('/api/v1/custom-exercises')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.items.find((i) => i.id === customExerciseId)).toBeDefined();
    });

    it('enforces tenant isolation: User B cannot get or update User A custom exercise', async () => {
      // User B tries to get User A's custom exercise
      const getRes = await request(app)
        .get(`/api/v1/custom-exercises/${customExerciseId}`)
        .set('Cookie', cookieB);

      expect(getRes.status).toBe(404);

      // User B tries to patch User A's custom exercise
      const patchRes = await request(app)
        .patch(`/api/v1/custom-exercises/${customExerciseId}`)
        .set('Cookie', cookieB)
        .set('X-CSRF-Token', csrfB)
        .send({ name: 'Hacked Name' });

      expect(patchRes.status).toBe(404);
    });

    it('allows owner User A to patch custom exercise', async () => {
      const res = await request(app)
        .patch(`/api/v1/custom-exercises/${customExerciseId}`)
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA)
        .send({ notes: 'Updated bicep curl instructions.' });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Updated bicep curl instructions.');
    });

    it('SAFETY INVARIANT: custom exercises NEVER appear in standard library search', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?q=Special%20Bicep%20Curl')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(0); // Proves custom exercises cannot contaminate library!
    });

    it('allows owner User A to delete custom exercise', async () => {
      const deleteRes = await request(app)
        .delete(`/api/v1/custom-exercises/${customExerciseId}`)
        .set('Cookie', cookieA)
        .set('X-CSRF-Token', csrfA);

      expect(deleteRes.status).toBe(204);

      const verifyRes = await request(app)
        .get(`/api/v1/custom-exercises/${customExerciseId}`)
        .set('Cookie', cookieA);

      expect(verifyRes.status).toBe(404);
    });
  });
});
