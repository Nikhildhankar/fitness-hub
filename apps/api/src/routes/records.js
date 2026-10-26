import express from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

/**
 * GET /api/v1/records
 * Returns all-time personal records for the user.
 */
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT es.exercise_id AS "exerciseId",
              e.name AS "name",
              MAX(es.weight_kg) AS "weightKg",
              MAX(es.reps) AS "reps",
              MAX(es.weight_kg * (1 + es.reps / 30.0)) AS "estimated1RmKg",
              MAX(es.weight_kg * es.reps) AS "volumeKg",
              MAX(es.created_at::date) AS "achievedOn"
       FROM exercise_sets es
       JOIN exercises e ON es.exercise_id = e.id
       WHERE es.user_id = $1 AND es.deleted_at IS NULL AND es.is_warmup = false
       GROUP BY es.exercise_id, e.name
       ORDER BY e.name ASC`,
      [req.user.id]
    );

    const items = rows.map(r => ({
      exerciseId: r.exerciseId,
      name: r.name,
      weightKg: r.weightKg !== null ? Math.round(parseFloat(r.weightKg) * 100) / 100 : null,
      reps: r.reps !== null ? parseInt(r.reps, 10) : null,
      estimated1RmKg: r.estimated1RmKg !== null ? Math.round(parseFloat(r.estimated1RmKg) * 100) / 100 : null,
      volumeKg: r.volumeKg !== null ? Math.round(parseFloat(r.volumeKg) * 100) / 100 : null,
      achievedOn: r.achievedOn ? r.achievedOn.toISOString().split('T')[0] : null,
    }));

    return res.status(200).json(items);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/records/consistency
 * Returns weekly consistency history and current streak.
 */
router.get('/consistency', async (req, res, next) => {
  try {
    const weeksCount = Math.min(52, Math.max(1, parseInt(req.query.weeks, 10) || 12));

    const { rows } = await pool.query(
      `SELECT date_trunc('week', ws.local_date)::date AS "weekStart",
              COUNT(ws.id)::int AS sessions
       FROM workout_sessions ws
       WHERE ws.user_id = $1 AND ws.status = 'finished'
         AND ws.local_date >= CURRENT_DATE - ($2 || ' weeks')::interval
       GROUP BY date_trunc('week', ws.local_date)
       ORDER BY "weekStart" DESC`,
      [req.user.id, weeksCount]
    );

    const formattedWeeks = rows.map(r => ({
      weekStart: r.weekStart ? r.weekStart.toISOString().split('T')[0] : null,
      sessions: r.sessions,
    }));

    // Calculate streak (consecutive weeks from current week)
    let streakWeeks = 0;
    for (const w of formattedWeeks) {
      if (w.sessions > 0) {
        streakWeeks++;
      } else {
        break;
      }
    }

    return res.status(200).json({
      weeks: formattedWeeks,
      streakWeeks,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
