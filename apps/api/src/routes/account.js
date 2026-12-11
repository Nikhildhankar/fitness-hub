import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { ZipArchive } from 'archiver';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireReauth } from '../middleware/reauth.js';
import { sensitiveAuthLimiter } from '../middleware/rate-limit.js';
import { verifyPassword } from '../auth/password.js';
import { verifyTotpCode } from '../auth/totp.js';
import { getUserKey } from '../crypto/user-keys.js';
import { decryptEnvelope } from '../crypto/envelope.js';
import {
  putObjectBuffer,
  getObjectBuffer,
  deleteObject,
  getExportDownloadUrl
} from '../media/s3.js';
import { logger } from '../logger/logger.js';

const router = Router();

const deletionRequestSchema = z.object({
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .regex(/^[0-9]{6}$/)
    .optional()
});

/**
 * Creates a ZIP buffer from an array of file objects: { name, content }
 */
export function createZipArchive(files) {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const chunks = [];
    archive.on('data', (chunk) => chunks.push(chunk));
    archive.on('end', () => resolve(Buffer.concat(chunks)));
    archive.on('error', (err) => reject(err));

    for (const f of files) {
      archive.append(f.content, { name: f.name });
    }
    archive.finalize();
  });
}

/**
 * Converts array of objects to simple CSV string.
 */
function toCsv(rows, headers) {
  if (!rows || rows.length === 0) {
    return headers.join(',') + '\n';
  }
  const lines = [headers.join(',')];
  for (const r of rows) {
    const values = headers.map((h) => {
      const val = r[h] !== undefined && r[h] !== null ? String(r[h]) : '';
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    });
    lines.push(values.join(','));
  }
  return lines.join('\n') + '\n';
}

/**
 * Executes irreversible crypto-shredding for a user account:
 * - Deletes user's DEK from `user_data_keys`
 * - Deletes user photos, media, and export files from storage
 * - Soft-deletes user record and marks deletion job done
 * - Revokes all active sessions
 */
export async function executeCryptoShredding(userId) {
  // 1. Delete all user media and photos from storage
  const { rows: mediaRows } = await pool.query(
    `SELECT object_key FROM media_asset WHERE owner_id = $1`,
    [userId]
  );
  for (const m of mediaRows) {
    await deleteObject(m.object_key);
  }

  // 2. Delete all export jobs and files
  const { rows: jobRows } = await pool.query(
    `SELECT result_key FROM jobs WHERE user_id = $1 AND result_key IS NOT NULL`,
    [userId]
  );
  for (const j of jobRows) {
    if (j.result_key) {
      await deleteObject(j.result_key);
    }
  }

  // 3. CRYPTO-SHREDDING: Destroy DEK in user_data_keys (SECURITY S-64)
  // Rendering all historical ciphertext permanently undecryptable
  await pool.query(`DELETE FROM user_data_keys WHERE user_id = $1`, [userId]);

  // 4. Mark user deleted and revoke all active auth sessions
  await pool.query(`UPDATE users SET deleted_at = now() WHERE id = $1`, [userId]);

  await pool.query(`UPDATE auth_sessions SET revoked_at = now() WHERE user_id = $1`, [userId]);

  await pool.query(
    `UPDATE jobs
     SET status = 'done', finished_at = now()
     WHERE user_id = $1 AND kind = 'deletion' AND status = 'queued'`,
    [userId]
  );

  return { shredded: true };
}

/**
 * Builds the complete export bundle for a user.
 */
export async function generateExportBundle(userId) {
  // Fetch user key for decrypting health data
  let dek = null;
  try {
    const userKey = await getUserKey(pool, userId);
    dek = userKey ? userKey.dek : null;
  } catch (err) {
    logger.warn({ err }, 'Could not retrieve user DEK during export');
  }

  // 1. Profile
  const { rows: userRows } = await pool.query(
    `SELECT id, email, display_name, timezone, locale, week_starts_on,
            goal, experience, equipment, max_sessions_per_week, mindset_mode,
            created_at, dob_enc
     FROM users WHERE id = $1`,
    [userId]
  );
  const user = userRows[0] || {};
  let decryptedDob = null;
  if (user.dob_enc && dek) {
    try {
      decryptedDob = decryptEnvelope(user.dob_enc, dek);
    } catch (e) {
      logger.warn({ e }, 'Failed to decrypt dob during export');
    }
  }
  const profileData = {
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    dob: decryptedDob,
    timezone: user.timezone,
    locale: user.locale,
    weekStartsOn: user.week_starts_on,
    goal: user.goal,
    experience: user.experience,
    equipment: user.equipment || [],
    maxSessionsPerWeek: user.max_sessions_per_week,
    mindsetMode: user.mindset_mode,
    createdAt: user.created_at
  };

  // 2. Consents
  const { rows: consentRows } = await pool.query(
    `SELECT type, version, granted, at FROM consent_ledger WHERE user_id = $1 ORDER BY at ASC`,
    [userId]
  );

  // 3. Injuries & updates
  const { rows: injuryRows } = await pool.query(
    `SELECT id, area, side, onset_on, severity, clinician_confirmed, status, created_at,
            cause_enc, diagnosis_enc, notes_enc
     FROM injuries WHERE user_id = $1 ORDER BY created_at ASC`,
    [userId]
  );
  const decryptedInjuries = injuryRows.map((inj) => {
    let cause = null;
    let diagnosis = null;
    let notes = null;
    if (dek) {
      try {
        if (inj.cause_enc) cause = decryptEnvelope(inj.cause_enc, dek);
      } catch (_err) {
        /* ignore decryption error */
      }
      try {
        if (inj.diagnosis_enc) diagnosis = decryptEnvelope(inj.diagnosis_enc, dek);
      } catch (_err) {
        /* ignore decryption error */
      }
      try {
        if (inj.notes_enc) notes = decryptEnvelope(inj.notes_enc, dek);
      } catch (_err) {
        /* ignore decryption error */
      }
    }
    return {
      id: inj.id,
      area: inj.area,
      side: inj.side,
      onsetOn: inj.onset_on,
      severity: inj.severity,
      clinicianConfirmed: inj.clinician_confirmed,
      status: inj.status,
      cause,
      diagnosis,
      notes,
      createdAt: inj.created_at
    };
  });

  // 4. Workout Sessions & Sets
  const { rows: sessionRows } = await pool.query(
    `SELECT id, started_at, finished_at, local_date::text AS local_date, perceived_effort, notes_enc, updated_at
     FROM workout_sessions WHERE user_id = $1 ORDER BY started_at ASC`,
    [userId]
  );
  const { rows: setRows } = await pool.query(
    `SELECT es.id, es.session_id, es.exercise_id, es.custom_exercise_id, es.set_index, es.reps, es.weight_kg, es.duration_s, es.rpe
     FROM exercise_sets es
     WHERE es.user_id = $1 AND es.deleted_at IS NULL
     ORDER BY es.session_id, es.set_index ASC`,
    [userId]
  );
  const { rows: painRows } = await pool.query(
    `SELECT pe.id, pe.session_id, pe.exercise_id, pe.injury_id, pe.at, pe.kind, pe.pain_0_10, pe.region, pe.sensation, pe.guidance_shown, pe.note_enc
     FROM pain_events pe
     WHERE pe.user_id = $1
     ORDER BY pe.at ASC`,
    [userId]
  );

  // 5. Check-ins & Readiness
  const { rows: checkInRows } = await pool.query(
    `SELECT id, week_start::text AS week_start, weight_kg_enc, measurements_enc, energy, pain_0_10, injury_status_enc, note_enc, created_at
     FROM check_ins WHERE user_id = $1 ORDER BY week_start ASC`,
    [userId]
  );
  const decryptedCheckIns = checkInRows.map((ci) => {
    let weightKg = null;
    let measurements = null;
    let note = null;
    if (dek) {
      if (ci.weight_kg_enc) {
        try {
          weightKg = JSON.parse(decryptEnvelope(ci.weight_kg_enc, dek));
        } catch (_err) {
          /* ignore */
        }
      }
      if (ci.measurements_enc) {
        try {
          measurements = JSON.parse(decryptEnvelope(ci.measurements_enc, dek));
        } catch (_err) {
          /* ignore */
        }
      }
      if (ci.note_enc) {
        try {
          note = decryptEnvelope(ci.note_enc, dek);
        } catch (_err) {
          /* ignore */
        }
      }
    }
    return {
      id: ci.id,
      weekStart: ci.week_start,
      weightKg: typeof weightKg === 'number' ? weightKg : null,
      measurements,
      energy: ci.energy,
      pain: ci.pain_0_10,
      note,
      createdAt: ci.created_at
    };
  });

  const { rows: readinessRows } = await pool.query(
    `SELECT on_date::text AS on_date, sleep, soreness, energy
     FROM readiness_entries WHERE user_id = $1 ORDER BY on_date ASC`,
    [userId]
  );

  // 6. User Photos
  const { rows: photoRows } = await pool.query(
    `SELECT pp.id, pp.week_start::text AS week_start, pp.angle, pp.media_id, m.object_key
     FROM progress_photos pp
     JOIN media_asset m ON m.id = pp.media_id
     WHERE pp.user_id = $1 AND m.status != 'deleted'`,
    [userId]
  );

  const files = [
    { name: 'profile.json', content: JSON.stringify(profileData, null, 2) },
    { name: 'consents.json', content: JSON.stringify(consentRows, null, 2) },
    { name: 'injuries.json', content: JSON.stringify(decryptedInjuries, null, 2) },
    {
      name: 'workouts.json',
      content: JSON.stringify(
        {
          sessions: sessionRows,
          sets: setRows,
          painEvents: painRows
        },
        null,
        2
      )
    },
    {
      name: 'checkins.json',
      content: JSON.stringify(
        {
          checkIns: decryptedCheckIns,
          readiness: readinessRows
        },
        null,
        2
      )
    },
    {
      name: 'workouts.csv',
      content: toCsv(setRows, [
        'session_id',
        'exercise_id',
        'set_index',
        'weight_kg',
        'reps',
        'rpe'
      ])
    },
    {
      name: 'checkins.csv',
      content: toCsv(decryptedCheckIns, ['weekStart', 'weightKg', 'energy', 'pain', 'note'])
    },
    {
      name: 'injuries.csv',
      content: toCsv(decryptedInjuries, [
        'id',
        'area',
        'side',
        'onsetOn',
        'severity',
        'status',
        'cause',
        'diagnosis'
      ])
    }
  ];

  // Append photo binary assets if present
  for (const p of photoRows) {
    try {
      const buffer = await getObjectBuffer(p.object_key);
      const filename = `photos/${p.week_start}_${p.angle}_${p.id}.webp`;
      files.push({ name: filename, content: buffer });
    } catch (e) {
      logger.warn({ e, key: p.object_key }, 'Failed to fetch photo buffer for export');
    }
  }

  return await createZipArchive(files);
}

/**
 * POST /api/v1/me/export
 * Starts a full user data export job (JSON, CSV, photos archive)
 * x-rate-limit: 2/day/user
 */
router.post(['/export', '/me/export'], requireAuth, requireReauth(10), async (req, res, next) => {
  try {
    const userId = req.user.id;

    // 1. Rate limiting check: 2/day/user
    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM jobs
       WHERE user_id = $1 AND kind = 'export' AND created_at > now() - interval '24 hours'`,
      [userId]
    );

    if (countRows[0].count >= 2) {
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Data export is limited to 2 requests per 24-hour period.'
      });
    }

    const jobId = crypto.randomUUID();
    const objectKey = `exports/${userId}/${jobId}.zip`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // 2. Insert initial queued job record
    await pool.query(
      `INSERT INTO jobs (id, user_id, kind, status, result_key, expires_at, created_at)
       VALUES ($1, $2, 'export', 'running', $3, $4, now())`,
      [jobId, userId, objectKey, expiresAt]
    );

    // 3. Generate export bundle
    const zipBuffer = await generateExportBundle(userId);

    // 4. Upload zip to storage
    await putObjectBuffer({
      objectKey,
      buffer: zipBuffer,
      contentType: 'application/zip'
    });

    // 5. Update job status to done
    await pool.query(
      `UPDATE jobs
       SET status = 'done', finished_at = now()
       WHERE id = $1`,
      [jobId]
    );

    // 6. Generate presigned download URL valid for 24 hours (SECURITY S-63)
    const downloadUrl = await getExportDownloadUrl({
      objectKey,
      expiresIn: 86400
    });

    return res.status(202).json({
      id: jobId,
      kind: 'export',
      status: 'done',
      downloadUrl,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/jobs/:id
 * Fetches status and download URL of a job
 */
router.get(['/jobs/:id', '/:id'], requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { rows } = await pool.query(
      `SELECT id, kind, status, result_key, expires_at, created_at, finished_at
       FROM jobs
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Job not found'
      });
    }

    const job = rows[0];
    const isExpired = job.expires_at && new Date(job.expires_at) < new Date();
    const finalStatus = isExpired ? 'expired' : job.status;

    let downloadUrl = null;
    if (finalStatus === 'done' && job.result_key) {
      downloadUrl = await getExportDownloadUrl({
        objectKey: job.result_key,
        expiresIn: 86400
      });
    }

    return res.status(200).json({
      id: job.id,
      kind: job.kind,
      status: finalStatus,
      downloadUrl,
      expiresAt: job.expires_at ? job.expires_at.toISOString() : null,
      createdAt: job.created_at.toISOString()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/v1/me
 * Requests account deletion with 7-day grace window
 */
router.delete(
  ['/', '/me'],
  requireAuth,
  sensitiveAuthLimiter,
  requireReauth(10),
  async (req, res, next) => {
    try {
      const parsed = deletionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'Invalid deletion request parameters',
          errors: parsed.error.format()
        });
      }

      const { password, totpCode } = parsed.data;
      const userId = req.user.id;

      const { rows } = await pool.query(
        `SELECT password_hash, totp_enabled, totp_secret_enc
       FROM users
       WHERE id = $1 AND deleted_at IS NULL`,
        [userId]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'User account not found'
        });
      }

      const user = rows[0];

      // Verify password
      const isPasswordValid = await verifyPassword(user.password_hash, password);
      if (!isPasswordValid) {
        return res.status(401).json({
          code: 'INVALID_CREDENTIALS',
          message: 'Incorrect password'
        });
      }

      // Verify TOTP if enabled
      if (user.totp_enabled) {
        if (!totpCode) {
          return res.status(401).json({
            code: 'TOTP_REQUIRED',
            message: 'Two-factor authentication code required'
          });
        }

        const { dek } = await getUserKey(pool, userId);
        const secret = decryptEnvelope(user.totp_secret_enc, dek);
        const isTotpValid = verifyTotpCode(secret, totpCode);

        if (!isTotpValid) {
          return res.status(401).json({
            code: 'INVALID_2FA',
            message: 'Invalid two-factor code'
          });
        }
      }

      // Schedule deletion: 7-day grace window (SECURITY S-64)
      const graceMs = 7 * 24 * 60 * 60 * 1000;
      const deletionScheduledFor = new Date(Date.now() + graceMs);

      await pool.query(
        `UPDATE users
       SET deletion_requested_at = now()
       WHERE id = $1`,
        [userId]
      );

      await pool.query(
        `INSERT INTO jobs (id, user_id, kind, status, expires_at, created_at)
       VALUES ($1, $2, 'deletion', 'queued', $3, now())`,
        [crypto.randomUUID(), userId, deletionScheduledFor]
      );

      return res.status(202).json({
        deletionScheduledFor: deletionScheduledFor.toISOString()
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/me/deletion/cancel
 * Cancels a pending account deletion during the 7-day grace window
 */
router.post(['/deletion/cancel', '/me/deletion/cancel'], requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;

    await pool.query(
      `UPDATE users
       SET deletion_requested_at = NULL
       WHERE id = $1 AND deleted_at IS NULL`,
      [userId]
    );

    await pool.query(
      `UPDATE jobs
       SET status = 'failed'
       WHERE user_id = $1 AND kind = 'deletion' AND status = 'queued'`,
      [userId]
    );

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
