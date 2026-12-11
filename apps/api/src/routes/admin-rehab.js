import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  publishRequestSchema,
  findReviewerPlaceholder,
  computeProtocolContentHash
} from '../rehab/schema.js';
import { saveProtocol } from '../rehab/ingest.js';

const router = Router();

/**
 * Format database protocol row and linked phases/exercises into AdminContent schema.
 */
async function formatAdminContent(client, protocolRow) {
  const reviewerRes = protocolRow.reviewer_id
    ? await client.query(
        'SELECT id, name, credential, registration_no FROM reviewers WHERE id = $1',
        [protocolRow.reviewer_id]
      )
    : { rows: [] };

  const reviewer = reviewerRes.rows[0]
    ? {
        id: reviewerRes.rows[0].id,
        name: reviewerRes.rows[0].name,
        credential: reviewerRes.rows[0].credential
      }
    : null;

  // Fetch phases and exercises
  const phasesRes = await client.query(
    `SELECT id, position, name, goals, frequency, stop_threshold, graduation_criteria
     FROM rehab_phases
     WHERE protocol_id = $1
     ORDER BY position ASC`,
    [protocolRow.id]
  );

  const phases = [];
  for (const ph of phasesRes.rows) {
    const exRes = await client.query(
      `SELECT re.id, re.position, re.exercise_id, re.dose, re.cues, re.stop_rules, re.kind,
              re.easier_exercise_id, re.harder_exercise_id, e.name as exercise_name, e.slug as exercise_slug
       FROM rehab_exercises re
       LEFT JOIN exercises e ON e.id = re.exercise_id
       WHERE re.phase_id = $1
       ORDER BY re.position ASC`,
      [ph.id]
    );

    phases.push({
      id: ph.id,
      position: ph.position,
      name: ph.name,
      goals: ph.goals,
      frequency: ph.frequency,
      stop_threshold: ph.stop_threshold,
      graduation_criteria: ph.graduation_criteria,
      exercises: exRes.rows.map((e) => ({
        id: e.id,
        position: e.position,
        exerciseId: e.exercise_id,
        exerciseSlug: e.exercise_slug,
        exerciseName: e.exercise_name,
        dose: e.dose,
        cues: e.cues,
        stopRules: e.stop_rules,
        kind: e.kind,
        easierExerciseId: e.easier_exercise_id,
        harderExerciseId: e.harder_exercise_id
      }))
    });
  }

  return {
    id: protocolRow.id,
    status: protocolRow.status,
    version: protocolRow.version,
    reviewer,
    reviewedOn: protocolRow.reviewed_on
      ? typeof protocolRow.reviewed_on === 'string'
        ? protocolRow.reviewed_on.slice(0, 10)
        : protocolRow.reviewed_on instanceof Date
          ? `${protocolRow.reviewed_on.getFullYear()}-${String(protocolRow.reviewed_on.getMonth() + 1).padStart(2, '0')}-${String(protocolRow.reviewed_on.getDate()).padStart(2, '0')}`
          : String(protocolRow.reviewed_on).slice(0, 10)
      : null,
    body: {
      slug: protocolRow.slug,
      area: protocolRow.area,
      title: protocolRow.title,
      audience: protocolRow.audience,
      exclusions: protocolRow.exclusions,
      red_flags: protocolRow.red_flags,
      source: protocolRow.source,
      phases
    }
  };
}

/**
 * GET /admin/rehab-protocols
 * List protocols across all statuses.
 */
router.get(
  '/rehab-protocols',
  requireAuth,
  requireRole(['editor', 'reviewer', 'admin']),
  async (req, res, next) => {
    try {
      const { status, limit = 20, cursor } = req.query;
      const numLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));

      let sql = `SELECT * FROM rehab_protocols WHERE 1=1`;
      const params = [];

      if (status) {
        params.push(status);
        sql += ` AND status = $${params.length}`;
      }

      if (cursor) {
        params.push(cursor);
        sql += ` AND title > $${params.length}`;
      }

      params.push(numLimit + 1);
      sql += ` ORDER BY title ASC LIMIT $${params.length}`;

      const { rows } = await pool.query(sql, params);
      const hasNext = rows.length > numLimit;
      const items = hasNext ? rows.slice(0, numLimit) : rows;
      const nextCursor = hasNext ? items[items.length - 1].title : null;

      const formatted = await Promise.all(items.map((r) => formatAdminContent(pool, r)));

      return res.status(200).json({
        items: formatted,
        nextCursor
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /admin/rehab-protocols
 * Create a new draft protocol.
 */
router.post(
  '/rehab-protocols',
  requireAuth,
  requireRole(['editor', 'admin']),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const bodyData = req.body?.body || req.body;
      const saved = await saveProtocol(client, bodyData, {
        allowPlaceholders: true,
        overrideStatus: 'draft'
      });

      const protoRes = await client.query('SELECT * FROM rehab_protocols WHERE id = $1', [
        saved.id
      ]);
      const result = await formatAdminContent(client, protoRes.rows[0]);

      await client.query('COMMIT');
      return res.status(201).json(result);
    } catch (err) {
      await client.query('ROLLBACK');
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message:
            (err.issues || err.issues || err.errors || [])[0]?.message ||
            'Protocol validation failed'
        });
      }
      if (
        (err.message && err.message.includes('unique constraint')) ||
        err.message.includes('slug')
      ) {
        return res.status(409).json({
          code: 'CONFLICT',
          message: err.message
        });
      }
      next(err);
    } finally {
      client.release();
    }
  }
);

/**
 * GET /admin/rehab-protocols/:id
 * Retrieve a single protocol by id.
 */
router.get(
  '/rehab-protocols/:id',
  requireAuth,
  requireRole(['editor', 'reviewer', 'admin']),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const protoRes = await pool.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      if (protoRes.rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Protocol not found'
        });
      }

      const result = await formatAdminContent(pool, protoRes.rows[0]);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /admin/rehab-protocols/:id
 * Edit a draft or in_review protocol.
 */
router.patch(
  '/rehab-protocols/:id',
  requireAuth,
  requireRole(['editor', 'admin']),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { id } = req.params;

      const checkRes = await client.query(
        'SELECT * FROM rehab_protocols WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (checkRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Protocol not found'
        });
      }

      const current = checkRes.rows[0];
      if (current.status === 'published' || current.status === 'retired') {
        await client.query('ROLLBACK');
        return res.status(409).json({
          code: 'CONFLICT',
          message: `Cannot edit protocol in '${current.status}' status. Create a new revision.`
        });
      }

      const bodyData = req.body?.body || req.body;
      const saved = await saveProtocol(client, bodyData, {
        allowPlaceholders: true,
        overrideStatus: current.status
      });

      const updated = await client.query('SELECT * FROM rehab_protocols WHERE id = $1', [saved.id]);
      const result = await formatAdminContent(client, updated.rows[0]);

      await client.query('COMMIT');
      return res.status(200).json(result);
    } catch (err) {
      await client.query('ROLLBACK');
      next(err);
    } finally {
      client.release();
    }
  }
);

/**
 * POST /admin/rehab-protocols/:id/submit
 * Submit draft protocol for review.
 */
router.post(
  '/rehab-protocols/:id/submit',
  requireAuth,
  requireRole(['editor', 'admin']),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const protoRes = await pool.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      if (protoRes.rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Protocol not found'
        });
      }

      const current = protoRes.rows[0];
      if (current.status !== 'draft') {
        return res.status(409).json({
          code: 'CONFLICT',
          message: `Protocol must be in 'draft' status to submit for review (current: '${current.status}')`
        });
      }

      await pool.query("UPDATE rehab_protocols SET status = 'in_review' WHERE id = $1", [id]);
      const updated = await pool.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      const result = await formatAdminContent(pool, updated.rows[0]);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /admin/rehab-protocols/:id/publish
 * Publish a protocol. Enforces zero REVIEWER placeholders, reviewer credentials, source, and date.
 */
router.post(
  '/rehab-protocols/:id/publish',
  requireAuth,
  requireRole(['reviewer', 'admin']),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { id } = req.params;
      const { reviewerId, source, reviewedOn } = publishRequestSchema.parse(req.body);

      const protoRes = await client.query(
        'SELECT * FROM rehab_protocols WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (protoRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Protocol not found'
        });
      }

      const current = protoRes.rows[0];
      if (current.status === 'published') {
        await client.query('ROLLBACK');
        return res.status(409).json({
          code: 'CONFLICT',
          message: 'Protocol is already published'
        });
      }

      // 1. Verify reviewer exists and is active
      const revRes = await client.query(
        'SELECT id, name, credential, active FROM reviewers WHERE id = $1',
        [reviewerId]
      );
      if (revRes.rows.length === 0 || !revRes.rows[0].active) {
        await client.query('ROLLBACK');
        return res.status(422).json({
          code: 'RULE_VIOLATION',
          message: 'Assigned reviewer does not exist or is not active.'
        });
      }

      // 2. Format protocol into object and scan for 'REVIEWER' placeholders
      const formatted = await formatAdminContent(client, current);
      const placeholderField = findReviewerPlaceholder(formatted.body);
      if (placeholderField) {
        await client.query('ROLLBACK');
        return res.status(422).json({
          code: 'RULE_VIOLATION',
          message: `Cannot publish protocol with unresolved 'REVIEWER' placeholder at field: ${placeholderField}`
        });
      }

      // 3. Compute SHA-256 content hash
      const contentHash = computeProtocolContentHash({
        ...formatted.body,
        reviewer: revRes.rows[0],
        source,
        reviewedOn
      });

      // 4. Update status to published
      await client.query(
        `UPDATE rehab_protocols
         SET status = 'published',
             reviewer_id = $1,
             source = $2,
             reviewed_on = $3,
             content_hash = $4,
             version = version + 1
         WHERE id = $5`,
        [reviewerId, source, reviewedOn, contentHash, id]
      );

      const publishedRow = await client.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      const result = await formatAdminContent(client, publishedRow.rows[0]);

      await client.query('COMMIT');
      return res.status(200).json(result);
    } catch (err) {
      await client.query('ROLLBACK');
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: (err.issues || err.issues || err.errors || [])[0]?.message || 'Validation failed'
        });
      }
      next(err);
    } finally {
      client.release();
    }
  }
);

/**
 * POST /admin/rehab-protocols/:id/retire
 * Immediately unpublish and retire protocol.
 */
router.post(
  '/rehab-protocols/:id/retire',
  requireAuth,
  requireRole(['reviewer', 'admin']),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const protoRes = await pool.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      if (protoRes.rows.length === 0) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Protocol not found'
        });
      }

      await pool.query("UPDATE rehab_protocols SET status = 'retired' WHERE id = $1", [id]);
      const updated = await pool.query('SELECT * FROM rehab_protocols WHERE id = $1', [id]);
      const result = await formatAdminContent(pool, updated.rows[0]);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /admin/reviewers
 * List clinical reviewers.
 */
router.get(
  '/reviewers',
  requireAuth,
  requireRole(['editor', 'reviewer', 'admin']),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, name, credential, registration_no, scope, active
         FROM reviewers
         ORDER BY name ASC`
      );
      return res.status(200).json(
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          credential: r.credential,
          registrationNo: r.registration_no,
          scope: r.scope,
          active: r.active
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /admin/reviewers
 * Register a new clinical reviewer.
 */
router.post('/reviewers', requireAuth, requireRole(['admin']), async (req, res, next) => {
  try {
    const { name, credential, registrationNo, scope = ['physiotherapy'] } = req.body || {};
    if (!name || !credential) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'name and credential are required'
      });
    }

    const resInsert = await pool.query(
      `INSERT INTO reviewers (name, credential, registration_no, scope, active)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id, name, credential, registration_no, scope, active`,
      [name, credential, registrationNo || null, scope]
    );

    const r = resInsert.rows[0];
    return res.status(201).json({
      id: r.id,
      name: r.name,
      credential: r.credential,
      registrationNo: r.registration_no,
      scope: r.scope,
      active: r.active
    });
  } catch (err) {
    next(err);
  }
});

export default router;
