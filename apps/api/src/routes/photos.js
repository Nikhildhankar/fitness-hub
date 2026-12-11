import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireReauth } from '../middleware/reauth.js';
import { requireConsent } from '../middleware/consent.js';
import { photoUploadLimiter } from '../middleware/rate-limit.js';
import {
  getPresignedUploadUrl,
  getPresignedDownloadUrl,
  getObjectBuffer,
  putObjectBuffer,
  deleteObject
} from '../media/s3.js';
import { processAndSanitizeImage } from '../media/sharp.js';
import { getUserKey, createUserKey } from '../crypto/user-keys.js';
import { decryptEnvelope } from '../crypto/envelope.js';

const router = Router();

const photoUploadRequestSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD date format'),
  angle: z.enum(['front', 'side', 'back']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  bytes: z.number().int().min(1).max(10485760) // 10 MB max
});

async function getOrInitUserKey(userId) {
  try {
    return await getUserKey(pool, userId);
  } catch (err) {
    if (err.code === 'KEY_NOT_FOUND') {
      return await createUserKey(pool, userId);
    }
    throw err;
  }
}

function safeDecryptString(buf, dek) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  try {
    return decryptEnvelope(buf, dek);
  } catch {
    return null;
  }
}

function formatDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date) {
    const year = val.getFullYear();
    const month = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(val).slice(0, 10);
}

/**
 * POST /photos/upload-url
 * Returns short-lived presigned upload URL for a progress photo.
 * Rate limit: 30/day/user (SECURITY S-40).
 */
router.post(
  ['/upload-url', '/photos/upload-url'],
  requireAuth,
  photoUploadLimiter,
  requireConsent('photos'),
  async (req, res, next) => {
    try {
      const body = photoUploadRequestSchema.parse(req.body);

      const mediaId = crypto.randomUUID();
      const ext = body.contentType.split('/')[1] || 'bin';
      const objectKey = `photos/${req.user.id}/${mediaId}.${ext}`;

      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      const uploadUrl = await getPresignedUploadUrl({
        objectKey,
        contentType: body.contentType,
        expiresIn: 600
      });

      const metadata = JSON.stringify({
        weekStart: body.weekStart,
        angle: body.angle
      });

      await pool.query(
        `INSERT INTO media_asset (id, owner_id, kind, status, object_key, content_type, bytes, source)
       VALUES ($1, $2, 'progress_photo', 'pending', $3, $4, $5, $6)`,
        [mediaId, req.user.id, objectKey, body.contentType, body.bytes, metadata]
      );

      return res.status(201).json({
        id: mediaId,
        uploadUrl,
        headers: {
          'Content-Type': body.contentType
        },
        expiresAt: expiresAt.toISOString()
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'Invalid photo upload request',
          errors: err.issues || err.errors
        });
      }
      next(err);
    }
  }
);

/**
 * POST /photos/:id/complete
 * Strips EXIF/GPS, resizes, re-encodes to WebP, and records progress photo.
 */
router.post(
  ['/:id/complete', '/photos/:id/complete'],
  requireAuth,
  requireConsent('photos'),
  async (req, res, next) => {
    const mediaId = req.params.id;

    try {
      const { rows } = await pool.query(
        `SELECT id, owner_id, kind, status, object_key, content_type, source
       FROM media_asset
       WHERE id = $1 AND owner_id = $2`,
        [mediaId, req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Media asset not found or not owned by user'
        });
      }

      const asset = rows[0];

      // Read uploaded raw object
      let rawBuffer;
      try {
        rawBuffer = await getObjectBuffer(asset.object_key);
      } catch {
        return res.status(400).json({
          code: 'OBJECT_NOT_FOUND',
          message: 'Uploaded photo not found in storage'
        });
      }

      // Process and sanitize image via Sharp (EXIF stripped, WebP re-encoded)
      try {
        const processed = await processAndSanitizeImage(rawBuffer);

        // Save sanitized image
        await putObjectBuffer({
          objectKey: asset.object_key,
          buffer: processed.sanitizedBuffer,
          contentType: 'image/webp'
        });

        // Save thumbnail
        const thumbKey = `photos/${req.user.id}/${mediaId}_thumb.webp`;
        await putObjectBuffer({
          objectKey: thumbKey,
          buffer: processed.thumbBuffer,
          contentType: 'image/webp'
        });

        await pool.query(
          `UPDATE media_asset
         SET status = 'ready',
             bytes = $1,
             width = $2,
             height = $3,
             content_type = 'image/webp'
         WHERE id = $4`,
          [processed.bytes, processed.width, processed.height, mediaId]
        );

        // Link to check_ins and progress_photos
        let meta = {};
        try {
          meta = JSON.parse(asset.source || '{}');
        } catch {
          meta = {};
        }

        if (meta.weekStart && meta.angle) {
          // Ensure check_in exists for user and weekStart
          const checkInRes = await pool.query(
            `INSERT INTO check_ins (user_id, week_start)
           VALUES ($1, $2)
           ON CONFLICT (user_id, week_start) DO UPDATE SET week_start = EXCLUDED.week_start
           RETURNING id`,
            [req.user.id, meta.weekStart]
          );
          const checkInId = checkInRes.rows[0].id;

          // Upsert into progress_photos
          await pool.query(
            `INSERT INTO progress_photos (user_id, check_in_id, media_id, week_start, angle)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (user_id, week_start, angle)
           DO UPDATE SET media_id = EXCLUDED.media_id, created_at = now()`,
            [req.user.id, checkInId, mediaId, meta.weekStart, meta.angle]
          );
        }

        return res.status(202).json({
          id: mediaId,
          status: 'ready'
        });
      } catch (processError) {
        await deleteObject(asset.object_key);
        await pool.query(`UPDATE media_asset SET status = 'rejected' WHERE id = $1`, [mediaId]);

        return res.status(400).json({
          code: 'PROCESSING_FAILED',
          message: processError.message || 'Photo processing and metadata sanitization failed'
        });
      }
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /photos/:id/url
 * Returns short-lived signed viewing URL (strictly <= 10m).
 * Response header: Cache-Control: private, no-store (SECURITY S-52, S-21).
 */
router.get(
  ['/:id/url', '/photos/:id/url'],
  requireAuth,
  requireConsent('photos'),
  async (req, res, next) => {
    const photoOrMediaId = req.params.id;

    try {
      // Check if ID is in progress_photos or media_asset
      const { rows } = await pool.query(
        `SELECT m.id, m.object_key, m.status
       FROM media_asset m
       LEFT JOIN progress_photos p ON p.media_id = m.id
       WHERE (m.id = $1 OR p.id = $1) AND m.owner_id = $2`,
        [photoOrMediaId, req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Photo not found or not owned by user'
        });
      }

      const asset = rows[0];
      if (asset.status !== 'ready') {
        return res.status(400).json({
          code: 'MEDIA_NOT_READY',
          message: `Photo is currently in ${asset.status} state`
        });
      }

      const signedUrl = await getPresignedDownloadUrl({
        objectKey: asset.object_key,
        expiresIn: 600 // 10 minutes max
      });

      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(200).json({
        url: signedUrl,
        expiresAt
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /photos/:id
 * Immediately deletes one photo from storage and database.
 */
router.delete(['/:id', '/photos/:id'], requireAuth, async (req, res, next) => {
  const id = req.params.id;

  try {
    // Find photo and media asset
    const { rows } = await pool.query(
      `SELECT p.id AS photo_id, m.id AS media_id, m.object_key
       FROM media_asset m
       LEFT JOIN progress_photos p ON p.media_id = m.id
       WHERE (p.id = $1 OR m.id = $1) AND m.owner_id = $2`,
      [id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Photo not found'
      });
    }

    const item = rows[0];

    // Delete S3 objects
    await deleteObject(item.object_key);
    const thumbKey = item.object_key.replace(/\.webp$/, '_thumb.webp');
    await deleteObject(thumbKey);

    // Hard-delete database rows
    if (item.photo_id) {
      await pool.query(`DELETE FROM progress_photos WHERE id = $1`, [item.photo_id]);
    }
    await pool.query(`DELETE FROM media_asset WHERE id = $1`, [item.media_id]);

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /photos
 * Deletes photos for a week, or all when all=true.
 * SECURITY S-18: bulk delete (all=true) requires recent re-auth.
 */
router.delete(['/', '/photos'], requireAuth, requireReauth(10), async (req, res, next) => {
  const { weekStart, all } = req.query;

  try {
    let query = `
      SELECT p.id AS photo_id, m.id AS media_id, m.object_key
      FROM progress_photos p
      JOIN media_asset m ON m.id = p.media_id
      WHERE p.user_id = $1
    `;
    const params = [req.user.id];

    if (all === 'true') {
      // Delete all
    } else if (weekStart) {
      params.push(weekStart);
      query += ` AND p.week_start = $2`;
    } else {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Specify weekStart or all=true to delete photos'
      });
    }

    const { rows } = await pool.query(query, params);

    for (const item of rows) {
      await deleteObject(item.object_key);
      const thumbKey = item.object_key.replace(/\.webp$/, '_thumb.webp');
      await deleteObject(thumbKey);

      await pool.query(`DELETE FROM progress_photos WHERE id = $1`, [item.photo_id]);
      await pool.query(`DELETE FROM media_asset WHERE id = $1`, [item.media_id]);
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/**
 * GET /photos
 * Photo references by week.
 */
router.get(['/', '/photos'], requireAuth, requireConsent('photos'), async (req, res, next) => {
  const { weekStart } = req.query;

  try {
    let query = `
      SELECT id, week_start::text AS week_start, angle, created_at
      FROM progress_photos
      WHERE user_id = $1
    `;
    const params = [req.user.id];

    if (weekStart) {
      params.push(weekStart);
      query += ` AND week_start = $2`;
    }

    query += ` ORDER BY week_start DESC, angle ASC`;

    const { rows } = await pool.query(query, params);

    const result = rows.map((r) => ({
      id: r.id,
      weekStart: formatDateOnly(r.week_start),
      angle: r.angle,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at
    }));

    return res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /compare
 * Compare two weeks side-by-side with notes.
 */
router.get(
  ['/compare', '/photos/compare'],
  requireAuth,
  requireConsent('photos'),
  async (req, res, next) => {
    const { weekA, weekB } = req.query;

    if (!weekA || !weekB) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Both weekA and weekB query parameters are required'
      });
    }

    try {
      const { dek } = await getOrInitUserKey(req.user.id);

      // Fetch photos for weekA and weekB
      const { rows: photoRows } = await pool.query(
        `SELECT id, week_start::text AS week_start, angle, created_at
       FROM progress_photos
       WHERE user_id = $1 AND week_start IN ($2, $3)
       ORDER BY angle ASC`,
        [req.user.id, weekA, weekB]
      );

      const photosA = photoRows
        .filter((p) => p.week_start === weekA)
        .map((p) => ({
          id: p.id,
          weekStart: weekA,
          angle: p.angle,
          createdAt: p.created_at instanceof Date ? p.created_at.toISOString() : p.created_at
        }));

      const photosB = photoRows
        .filter((p) => p.week_start === weekB)
        .map((p) => ({
          id: p.id,
          weekStart: weekB,
          angle: p.angle,
          createdAt: p.created_at instanceof Date ? p.created_at.toISOString() : p.created_at
        }));

      // Fetch check-in notes for weekA and weekB
      const { rows: checkInRows } = await pool.query(
        `SELECT week_start::text AS week_start, note_enc
       FROM check_ins
       WHERE user_id = $1 AND week_start IN ($2, $3)`,
        [req.user.id, weekA, weekB]
      );

      let noteA = null;
      let noteB = null;
      for (const c of checkInRows) {
        if (c.week_start === weekA) {
          noteA = safeDecryptString(c.note_enc, dek);
        } else if (c.week_start === weekB) {
          noteB = safeDecryptString(c.note_enc, dek);
        }
      }

      return res.status(200).json({
        a: {
          weekStart: weekA,
          photos: photosA
        },
        b: {
          weekStart: weekB,
          photos: photosB
        },
        notes: {
          a: noteA,
          b: noteB
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
