import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getPresignedUploadUrl,
  getObjectBuffer,
  putObjectBuffer,
  deleteObject
} from '../media/s3.js';
import { processAndSanitizeImage } from '../media/sharp.js';

const router = Router();

const uploadRequestSchema = z.object({
  kind: z.enum(['custom_image', 'custom_video']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4']),
  bytes: z.number().int().min(1).max(52428800)
});

/**
 * Checks if user has actively granted the specified consent type.
 */
async function hasConsent(userId, consentType) {
  const { rows } = await pool.query(
    `SELECT granted
     FROM consent_ledger
     WHERE user_id = $1 AND type = $2
     ORDER BY at DESC
     LIMIT 1`,
    [userId, consentType]
  );

  return rows.length > 0 && rows[0].granted === true;
}

/**
 * POST /api/v1/media/upload-url
 * Returns a short-lived presigned upload ticket for user media.
 */
router.post('/upload-url', requireAuth, async (req, res, next) => {
  try {
    const body = uploadRequestSchema.parse(req.body);

    // Verify media_upload consent (SECURITY S-60, PRD W3)
    const consentGranted = await hasConsent(req.user.id, 'media_upload');
    if (!consentGranted) {
      return res.status(403).json({
        code: 'CONSENT_REQUIRED',
        message: 'Active consent for media_upload is required to upload media'
      });
    }

    const mediaId = crypto.randomUUID();
    const ext = body.contentType.split('/')[1] || 'bin';
    const objectKey = `custom/${req.user.id}/${mediaId}.${ext}`;

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    const uploadUrl = await getPresignedUploadUrl({
      objectKey,
      contentType: body.contentType,
      expiresIn: 900
    });

    await pool.query(
      `INSERT INTO media_asset (id, owner_id, kind, status, object_key, content_type, bytes)
       VALUES ($1, $2, $3, 'pending', $4, $5, $6)`,
      [mediaId, req.user.id, body.kind, objectKey, body.contentType, body.bytes]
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
        message: 'Invalid upload request',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * POST /api/v1/media/:id/complete
 * Mark the upload finished; triggers validation, EXIF stripping and re-encoding.
 */
router.post('/:id/complete', requireAuth, async (req, res, next) => {
  const mediaId = req.params.id;

  try {
    const { rows } = await pool.query(
      `SELECT id, owner_id, kind, status, object_key, content_type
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

    // Read uploaded object
    let rawBuffer;
    try {
      rawBuffer = await getObjectBuffer(asset.object_key);
    } catch (err) {
      return res.status(400).json({
        code: 'OBJECT_NOT_FOUND',
        message: 'Uploaded object was not found in storage'
      });
    }

    // Process image via Sharp
    try {
      if (asset.kind === 'custom_image') {
        const processed = await processAndSanitizeImage(rawBuffer);

        // Upload sanitized image and thumbnail
        await putObjectBuffer({
          objectKey: asset.object_key,
          buffer: processed.sanitizedBuffer,
          contentType: 'image/webp'
        });

        const thumbKey = `custom/${req.user.id}/${mediaId}_thumb.webp`;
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
      } else {
        // Video kind: mark ready in v1
        await pool.query(`UPDATE media_asset SET status = 'ready' WHERE id = $1`, [mediaId]);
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
        message: processError.message || 'Media processing and sanitization failed'
      });
    }
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/media/:id
 * Media processing status.
 */
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, status
       FROM media_asset
       WHERE id = $1 AND (owner_id = $2 OR owner_id IS NULL)`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Media asset not found'
      });
    }

    return res.status(200).json({
      id: rows[0].id,
      status: rows[0].status
    });
  } catch (err) {
    next(err);
  }
});

export default router;
