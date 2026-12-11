import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// In-memory idempotency cache: Map<key, { response, expiresAt }>`
const idempotencyCache = new Map();

function getCachedIdempotentResponse(key, userId) {
  const compositeKey = `${userId}:${key}`;
  const entry = idempotencyCache.get(compositeKey);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    idempotencyCache.delete(compositeKey);
    return null;
  }
  return entry.response;
}

function setCachedIdempotentResponse(key, userId, response) {
  const compositeKey = `${userId}:${key}`;
  idempotencyCache.set(compositeKey, {
    response,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
  });
}

const customExerciseInputSchema = z.object({
  clientId: z.string().uuid().optional(),
  name: z.string().min(1).max(120),
  equipment: z.array(z.string().max(40)).max(20).default([]),
  muscles: z.array(z.string().max(40)).max(20).default([]),
  movementPattern: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
  mediaId: z.string().uuid().nullable().optional(),
  basedOnExerciseId: z.string().uuid().nullable().optional()
});

/**
 * Format custom exercise row into OpenAPI CustomExercise schema
 */
function formatCustomExercise(row) {
  return {
    id: row.id,
    clientId: row.client_id || undefined,
    name: row.name,
    equipment: row.equipment || [],
    muscles: row.muscles || [],
    movementPattern: row.movement_pattern || undefined,
    notes: row.notes || undefined,
    mediaId: row.media_id || undefined,
    basedOnExerciseId: row.based_on_exercise_id || undefined,
    verified: false, // Invariant: Always unverified
    createdAt: row.created_at.toISOString()
  };
}

/**
 * POST /custom-exercises
 * Create a custom exercise (always unverified).
 */
router.post('/', requireAuth, async (req, res, next) => {
  const idempotencyKey = req.headers['idempotency-key'];
  if (!idempotencyKey) {
    return res.status(400).json({
      code: 'VALIDATION_FAILED',
      message: 'Idempotency-Key header is required'
    });
  }

  // Check replay
  const cached = getCachedIdempotentResponse(idempotencyKey, req.user.id);
  if (cached) {
    return res.status(201).json(cached);
  }

  try {
    const input = customExerciseInputSchema.parse(req.body);

    const insertSql = `
      INSERT INTO custom_exercises (
        user_id, client_id, name, equipment, muscles,
        movement_pattern, notes, media_id, based_on_exercise_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      req.user.id,
      input.clientId || null,
      input.name,
      input.equipment,
      input.muscles,
      input.movementPattern || null,
      input.notes || null,
      input.mediaId || null,
      input.basedOnExerciseId || null
    ];

    const { rows } = await pool.query(insertSql, values);
    const created = formatCustomExercise(rows[0]);

    setCachedIdempotentResponse(idempotencyKey, req.user.id, created);
    return res.status(201).json(created);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid custom exercise input',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * GET /custom-exercises
 * List custom exercises for the authenticated user.
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM custom_exercises
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    const items = rows.map(formatCustomExercise);
    return res.status(200).json({
      items,
      nextCursor: null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /custom-exercises/:id
 * Get a custom exercise.
 */
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM custom_exercises
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Custom exercise not found'
      });
    }

    return res.status(200).json(formatCustomExercise(rows[0]));
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /custom-exercises/:id
 * Update a custom exercise.
 */
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const input = customExerciseInputSchema.partial().parse(req.body);

    const existing = await pool.query(
      `SELECT * FROM custom_exercises WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Custom exercise not found'
      });
    }

    const updateSql = `
      UPDATE custom_exercises
      SET name = COALESCE($1, name),
          equipment = COALESCE($2, equipment),
          muscles = COALESCE($3, muscles),
          movement_pattern = COALESCE($4, movement_pattern),
          notes = COALESCE($5, notes),
          media_id = COALESCE($6, media_id)
      WHERE id = $7 AND user_id = $8
      RETURNING *
    `;

    const values = [
      input.name || null,
      input.equipment || null,
      input.muscles || null,
      input.movementPattern || null,
      input.notes || null,
      input.mediaId || null,
      req.params.id,
      req.user.id
    ];

    const { rows } = await pool.query(updateSql, values);
    return res.status(200).json(formatCustomExercise(rows[0]));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid custom exercise input',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * DELETE /custom-exercises/:id
 * Delete a custom exercise.
 */
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM custom_exercises WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rowCount === 0) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Custom exercise not found'
      });
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
