import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const patchSchema = z.object({
  paused: z.boolean().optional(),
  currentWeek: z.number().int().min(1).max(52).optional(),
  personalDefinition: z.record(z.any()).optional(),
});

router.use(requireAuth);

/**
 * GET /api/v1/user-programs/:id
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'User program not found' });
    }

    const { rows } = await pool.query(
      `SELECT id, program_id AS "programId", started_on AS "startedOn",
              current_week AS "currentWeek", paused,
              personal_definition AS "personalDefinition"
       FROM user_programs
       WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'User program not found' });
    }

    return res.status(200).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/user-programs/:id
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'User program not found' });
    }

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: parsed.error.message });
    }

    const updates = [];
    const params = [id, req.user.id];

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
    if (rows.length === 0) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'User program not found' });
    }

    return res.status(200).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
