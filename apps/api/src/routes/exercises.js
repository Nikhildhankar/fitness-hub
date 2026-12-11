import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { listExercises, getExerciseById } from '../exercises/service.js';

const router = Router();

const listQuerySchema = z.object({
  q: z.string().max(80).optional(),
  muscle: z.string().optional(),
  equipment: z.string().optional(),
  difficulty: z.coerce.number().min(1).max(5).optional(),
  pattern: z.string().optional(),
  place: z.string().optional(),
  includeWarned: z.coerce.boolean().optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().min(1).max(100).default(25)
});

const idParamSchema = z.object({
  id: z.string().uuid()
});

/**
 * GET /exercises
 * Search and filter the library; blocked exercises are excluded.
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const result = await listExercises(query);
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid query parameters',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

/**
 * GET /exercises/:id
 * Exercise detail with this user's injury effect.
 */
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const exercise = await getExerciseById(id);

    if (!exercise) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Exercise not found'
      });
    }

    return res.status(200).json(exercise);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid exercise ID',
        errors: err.issues || err.errors
      });
    }
    next(err);
  }
});

export default router;
