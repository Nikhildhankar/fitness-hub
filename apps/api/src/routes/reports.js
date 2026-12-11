import express from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { putObjectBuffer, getExportDownloadUrl } from '../media/s3.js';
import { generatePhysioPdf } from '../reports/physio-pdf.js';
import { acknowledgeSafetyEvent } from '../safety/safety-events.js';

const router = express.Router();

const physioReportRequestSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  include: z.array(z.enum(['sessions', 'symptoms', 'rehab', 'injuries'])).min(1),
  linkExpiresInDays: z.number().int().min(1).max(30).default(1)
});

const safetyAckSchema = z.object({
  safetyEventId: z.string().uuid()
});

router.use(requireAuth);

/**
 * POST /reports/physio
 * "Share with my physio": On-demand clinical PDF summary export with expiring link (REHAB-12).
 * Returns 202 Accepted with completed Job and signed presigned S3 download link.
 */
router.post('/physio', requireConsent('health_data'), async (req, res, next) => {
  try {
    const body = physioReportRequestSchema.parse(req.body);
    const userId = req.user.id;

    // 1. Gather injuries
    const injRes = await pool.query(
      `SELECT area, severity, status, onset_on, clinician_confirmed
       FROM injuries
       WHERE user_id = $1`,
      [userId]
    );

    // 2. Gather active rehab plans
    const rehabRes = await pool.query(
      `SELECT p.*, ph.name AS phase_name, ph.position AS phase_position,
              pr.title AS protocol_title, r.name AS rev_name, r.registration_no AS rev_reg
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       LEFT JOIN rehab_protocols pr ON p.protocol_id = pr.id
       LEFT JOIN reviewers r ON pr.reviewer_id = r.id
       WHERE p.user_id = $1 AND p.state NOT IN ('completed')`,
      [userId]
    );

    const rehabPlans = rehabRes.rows.map((r) => ({
      protocolTitle: r.protocol_title,
      phaseName: r.phase_name,
      phasePosition: r.phase_position,
      state: r.state,
      startedOn: r.started_on ? r.started_on.toISOString().slice(0, 10) : null,
      reviewer: r.rev_name ? { name: r.rev_name, registrationNumber: r.rev_reg } : null
    }));

    // 3. Gather rehab logs
    const logsRes = await pool.query(
      `SELECT id, on_date, pain_before, pain_after
       FROM rehab_logs
       WHERE user_id = $1 AND on_date >= $2 AND on_date <= $3
       ORDER BY on_date DESC`,
      [userId, body.from, body.to]
    );

    // 4. Gather flare-ups
    const flareRes = await pool.query(
      `SELECT id, at, suspected_triggers
       FROM flare_ups
       WHERE user_id = $1 AND at >= $2 AND at <= ($3::date + 1)
       ORDER BY at DESC`,
      [userId, body.from, body.to]
    );

    // 5. Gather workout sessions
    const wsRes = await pool.query(
      `SELECT id, local_date, perceived_effort
       FROM workout_sessions
       WHERE user_id = $1 AND local_date >= $2 AND local_date <= $3
       ORDER BY local_date DESC`,
      [userId, body.from, body.to]
    );

    // 6. Gather return ladder stages
    const stagesRes = await pool.query(
      `SELECT position, name, confirmed_at
       FROM return_stages
       WHERE user_id = $1
       ORDER BY position ASC`,
      [userId]
    );

    // Generate valid PDF document
    const pdfBuffer = generatePhysioPdf({
      userId,
      from: body.from,
      to: body.to,
      include: body.include,
      injuries: injRes.rows,
      rehabPlans,
      rehabLogs: logsRes.rows.map((l) => ({
        date: l.on_date ? l.on_date.toISOString().slice(0, 10) : null,
        painBefore: l.pain_before,
        painAfter: l.pain_after
      })),
      flareUps: flareRes.rows.map((f) => ({
        date: f.at ? f.at.toISOString().slice(0, 10) : null,
        suspectedTriggers: f.suspected_triggers || []
      })),
      sessions: wsRes.rows.map((s) => ({
        date: s.local_date ? s.local_date.toISOString().slice(0, 10) : null,
        perceivedEffort: s.perceived_effort
      })),
      returnStages: stagesRes.rows.map((stg) => ({
        position: stg.position,
        name: stg.name,
        confirmedAt: stg.confirmed_at ? stg.confirmed_at.toISOString() : null
      }))
    });

    const reportId = crypto.randomUUID();
    const objectKey = `physio-reports/${userId}/${reportId}.pdf`;
    const expiresInSeconds = (body.linkExpiresInDays || 1) * 86400;

    // Upload to S3 storage
    await putObjectBuffer({
      objectKey,
      buffer: pdfBuffer,
      contentType: 'application/pdf'
    });

    // Generate presigned expiring download URL
    const downloadUrl = await getExportDownloadUrl({
      objectKey,
      expiresIn: expiresInSeconds
    });

    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

    // Save job record
    const jobRes = await pool.query(
      `INSERT INTO jobs (id, user_id, kind, status, result_key, expires_at, finished_at)
       VALUES ($1, $2, 'physio_report', 'done', $3, $4, NOW())
       RETURNING id, kind, status, result_key, expires_at, created_at, finished_at`,
      [reportId, userId, objectKey, expiresAt]
    );

    const job = jobRes.rows[0];

    return res.status(202).json({
      id: job.id,
      type: 'physio_report',
      kind: job.kind,
      status: job.status,
      downloadUrl,
      expiresAt: job.expires_at.toISOString(),
      disclaimer:
        'This summary report is generated for consultation with your qualified physiotherapist only.'
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

/**
 * GET /reports/physio/:id
 * Retrieve details and fresh presigned download URL for a generated physio report.
 */
router.get('/physio/:id', requireConsent('health_data'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const jobRes = await pool.query(
      `SELECT * FROM jobs WHERE id = $1 AND user_id = $2 AND kind = 'physio_report'`,
      [id, req.user.id]
    );

    if (jobRes.rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Physio report not found' });
    }

    const job = jobRes.rows[0];
    const isExpired = job.expires_at && new Date() > new Date(job.expires_at);

    let downloadUrl = null;
    if (!isExpired && job.result_key) {
      downloadUrl = await getExportDownloadUrl({
        objectKey: job.result_key,
        expiresIn: 3600
      });
    }

    return res.status(200).json({
      id: job.id,
      kind: job.kind,
      status: isExpired ? 'expired' : job.status,
      downloadUrl,
      expiresAt: job.expires_at ? job.expires_at.toISOString() : null,
      disclaimer:
        'This summary report is generated for consultation with your qualified physiotherapist only.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /safety/acknowledge
 * Acknowledge red-flag safety guidance before continuing (REHAB-07).
 */
router.post(['/acknowledge', '/safety/acknowledge'], async (req, res, next) => {
  try {
    const body = safetyAckSchema.parse(req.body);

    const updated = await acknowledgeSafetyEvent(req.user.id, body.safetyEventId);
    if (!updated) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Safety event not found' });
    }

    // If user has any rehab plan in needs_review, return it to phase_1 conservative care
    await pool.query(
      `UPDATE user_rehab_plans
       SET state = 'phase_1', phase_started_on = CURRENT_DATE
       WHERE user_id = $1 AND state = 'needs_review'`,
      [req.user.id]
    );

    return res.status(204).send();
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', errors: err.issues || err.errors });
    }
    next(err);
  }
});

export default router;
