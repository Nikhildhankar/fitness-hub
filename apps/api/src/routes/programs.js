import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const programPatchSchema = z.object({
  paused: z.boolean().optional(),
  currentWeek: z.number().int().min(1).max(52).optional(),
  personalDefinition: z.record(z.any()).optional(),
});

// All program endpoints require authentication
router.use(requireAuth);

/**
 * GET /api/v1/programs/active
 * Get the user's currently active program.
 */
router.get('/active', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT up.id, up.program_id AS "programId", up.started_on AS "startedOn",
              up.current_week AS "currentWeek", up.paused,
              up.personal_definition AS "personalDefinition",
              p.slug, p.name, p.weeks, p.equipment, p.level
       FROM user_programs up
       JOIN programs p ON up.program_id = p.id
       WHERE up.user_id = $1 AND up.paused = false
       ORDER BY up.started_on DESC, up.id DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(200).json({ activeProgram: null });
    }

    const row = rows[0];
    return res.status(200).json({
      activeProgram: {
        id: row.id,
        programId: row.programId,
        startedOn: row.startedOn,
        currentWeek: row.currentWeek,
        paused: row.paused,
        personalDefinition: row.personalDefinition,
        program: {
          slug: row.slug,
          name: row.name,
          weeks: row.weeks,
          equipment: row.equipment,
          level: row.level,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/programs/active
 * Update the user's active program.
 */
router.patch('/active', async (req, res, next) => {
  try {
    const parsed = programPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: parsed.error.message });
    }

    const { rows: activeRows } = await pool.query(
      `SELECT id FROM user_programs WHERE user_id = $1 ORDER BY started_on DESC, id DESC LIMIT 1`,
      [req.user.id]
    );

    if (activeRows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'No active program found' });
    }

    const userProgramId = activeRows[0].id;
    const updates = [];
    const params = [userProgramId, req.user.id];

    if (parsed.data.paused !== undefined) {
      params.push(parsed.data.paused);
      updates.push(`paused = $${params.length}`);
    }

    if (parsed.data.currentWeek !== undefined) {
      params.push(parsed.data.currentWeek);
      updates.push(`current_week = $${params.length}`);
    }

    if (parsed.data.personalDefinition !== undefined) {
      params.push(JSON.stringify(parsed.data.personalDefinition));
      updates.push(`personal_definition = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'No fields to update' });
    }

    const updateQuery = `
      UPDATE user_programs
      SET ${updates.join(', ')}
      WHERE id = $1 AND user_id = $2
      RETURNING id, program_id AS "programId", started_on AS "startedOn",
                current_week AS "currentWeek", paused,
                personal_definition AS "personalDefinition"
    `;

    const { rows } = await pool.query(updateQuery, params);
    return res.status(200).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/programs
 * List library programs with optional equipment/level filters and cursor pagination.
 */
router.get('/', async (req, res, next) => {
  try {
    const { equipment, level, cursor: _cursor, limit: limitQuery } = req.query;
    const limit = Math.min(100, Math.max(1, parseInt(limitQuery, 10) || 20));

    let query = `
      SELECT id, slug, name, weeks, equipment, level, definition->>'description' AS description, created_at
      FROM (
        SELECT id, slug, name, weeks, equipment, level, definition, NOW() as created_at
        FROM programs
        WHERE status = 'published'
      ) p
      WHERE 1=1
    `;
    const params = [];

    if (equipment) {
      params.push([equipment]);
      query += ` AND equipment && $${params.length}::text[]`;
    }

    if (level) {
      params.push(level);
      query += ` AND level = $${params.length}`;
    }

    query += ` ORDER BY name ASC LIMIT $${params.length + 1}`;
    params.push(limit + 1);

    const { rows } = await pool.query(query, params);
    const hasNext = rows.length > limit;
    const items = (hasNext ? rows.slice(0, limit) : rows).map(r => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      weeks: r.weeks,
      equipment: r.equipment,
      level: r.level,
      description: r.description || null,
    }));

    return res.status(200).json({
      items,
      nextCursor: hasNext ? Buffer.from(items[items.length - 1].id).toString('base64') : null,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/programs/:id
 * Program detail including schedule and cue cards.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Program not found' });
    }

    const { rows } = await pool.query(
      `SELECT id, slug, name, weeks, equipment, level, definition
       FROM programs
       WHERE id = $1 AND status = 'published'`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Program not found' });
    }

    const prog = rows[0];
    const def = prog.definition || {};

    return res.status(200).json({
      id: prog.id,
      slug: prog.slug,
      name: prog.name,
      weeks: prog.weeks,
      equipment: prog.equipment,
      level: prog.level,
      description: def.description || null,
      schedule: def.schedule || [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/programs/:id/start
 * Enroll user in a program, creating an isolated personal copy in user_programs.
 */
router.post('/:id/start', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Program not found' });
    }

    const { rows: progRows } = await pool.query(
      `SELECT id, definition FROM programs WHERE id = $1 AND status = 'published'`,
      [id]
    );

    if (progRows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Program not found' });
    }

    const program = progRows[0];

    // Insert new user_program with cloned personal_definition
    const { rows: upRows } = await pool.query(
      `INSERT INTO user_programs (user_id, program_id, personal_definition, started_on, current_week, paused)
       VALUES ($1, $2, $3, CURRENT_DATE, 1, false)
       RETURNING id, program_id AS "programId", started_on AS "startedOn",
                 current_week AS "currentWeek", paused,
                 personal_definition AS "personalDefinition"`,
      [req.user.id, program.id, JSON.stringify(program.definition)]
    );

    return res.status(201).json(upRows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
