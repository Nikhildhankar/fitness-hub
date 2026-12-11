import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB max
});

// In-memory preview cache keyed by preview ID
export const previewCache = new Map();

// Periodic cleanup of previews older than 1 hour
setInterval(
  () => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    for (const [id, entry] of previewCache.entries()) {
      if (entry.createdAt < oneHourAgo) {
        previewCache.delete(id);
      }
    }
  },
  10 * 60 * 1000
).unref();

/**
 * Parses raw CSV text into array of object rows.
 */
export function parseCsvText(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  // Parse header line
  const rawHeaders = splitCsvLine(lines[0]);
  const headers = rawHeaders.map((h) =>
    h
      .toLowerCase()
      .trim()
      .replace(/[\s-]+/g, '_')
  );

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const rawValues = splitCsvLine(lines[i]);
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = rawValues[idx] !== undefined ? rawValues[idx].trim() : '';
    });
    rows.push({ lineNumber: i, data: rowObj });
  }

  return { headers, rows };
}

/**
 * Helper to split a single CSV line honoring quotes.
 */
function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * Validates parsed rows for workout history import.
 */
export function validateWorkoutRows(rows) {
  const valid = [];
  const errors = [];

  for (const { lineNumber, data } of rows) {
    const issues = [];

    // 1. Date
    const rawDate = data.date || data.workout_date || data.session_date;
    let formattedDate = null;
    if (!rawDate) {
      issues.push('Missing date');
    } else {
      const parsedDate = new Date(rawDate);
      if (isNaN(parsedDate.getTime())) {
        issues.push('Invalid date format (must be YYYY-MM-DD or ISO)');
      } else {
        formattedDate = parsedDate.toISOString().slice(0, 10);
      }
    }

    // 2. Exercise name
    const exerciseName = (data.exercise_name || data.exercise || data.name || '').trim();
    if (!exerciseName) {
      issues.push('Missing exercise name');
    }

    // 3. Set number
    const rawSet = data.set_number || data.set || data.set_index || '1';
    const setNumber = parseInt(rawSet, 10);
    if (isNaN(setNumber) || setNumber < 1) {
      issues.push('Invalid set number (must be integer >= 1)');
    }

    // 4. Weight (kg)
    const rawWeight = data.weight_kg || data.weight || data.load_kg || data.load || '0';
    const weightKg = parseFloat(rawWeight);
    if (isNaN(weightKg) || weightKg < 0) {
      issues.push('Invalid weight (must be number >= 0)');
    }

    // 5. Reps
    const rawReps = data.reps || data.repetitions || '0';
    const reps = parseInt(rawReps, 10);
    if (isNaN(reps) || reps < 0) {
      issues.push('Invalid reps (must be integer >= 0)');
    }

    // 6. RPE (optional, between 1 and 10)
    const rawRpe = data.rpe;
    let rpe = null;
    if (rawRpe !== undefined && rawRpe !== '') {
      rpe = parseFloat(rawRpe);
      if (isNaN(rpe) || rpe < 1 || rpe > 10) {
        issues.push('Invalid RPE (must be between 1 and 10)');
      }
    }

    if (issues.length > 0) {
      errors.push({
        row: lineNumber,
        issue: issues.join('; ')
      });
    } else {
      valid.push({
        row: lineNumber,
        date: formattedDate,
        exerciseName,
        setNumber,
        weightKg,
        reps,
        rpe
      });
    }
  }

  return { valid, errors };
}

/**
 * POST /api/v1/imports/workouts
 * Accepts CSV file (multipart or raw text) and generates an ImportPreview
 */
router.post(
  ['/workouts', '/imports/workouts'],
  requireAuth,
  upload.single('file'),
  async (req, res, next) => {
    try {
      let csvContent = '';
      if (req.file && req.file.buffer) {
        csvContent = req.file.buffer.toString('utf-8');
      } else if (req.body && req.body.csv) {
        csvContent = req.body.csv;
      } else if (typeof req.body === 'string' && req.body.includes(',')) {
        csvContent = req.body;
      } else {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'CSV file or csv text is required'
        });
      }

      const { rows } = parseCsvText(csvContent);
      if (rows.length > 50000) {
        return res.status(400).json({
          code: 'FILE_TOO_LARGE',
          message: 'CSV exceeds maximum limit of 50,000 rows'
        });
      }

      const { valid, errors } = validateWorkoutRows(rows);
      const previewId = crypto.randomUUID();

      previewCache.set(previewId, {
        id: previewId,
        userId: req.user.id,
        createdAt: Date.now(),
        rows: rows.length,
        validCount: valid.length,
        validData: valid,
        errors
      });

      return res.status(200).json({
        id: previewId,
        rows: rows.length,
        valid: valid.length,
        errors
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/imports/workouts/:id/commit
 * Commits valid rows from preview into workout sessions and sets
 */
router.post(
  ['/workouts/:id/commit', '/imports/workouts/:id/commit'],
  requireAuth,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const preview = previewCache.get(id);
      if (!preview || preview.userId !== userId) {
        return res.status(404).json({
          code: 'NOT_FOUND',
          message: 'Import preview not found or expired'
        });
      }

      if (preview.validData.length === 0) {
        return res.status(400).json({
          code: 'NO_VALID_ROWS',
          message: 'No valid rows to commit from this import'
        });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Group valid sets by date
        const byDate = new Map();
        for (const item of preview.validData) {
          if (!byDate.has(item.date)) {
            byDate.set(item.date, []);
          }
          byDate.get(item.date).push(item);
        }

        // Cache known exercise names
        const { rows: standardExercises } = await client.query(
          `SELECT id, LOWER(name) AS lower_name FROM exercises`
        );
        const standardMap = new Map(standardExercises.map((e) => [e.lower_name, e.id]));

        const { rows: customExercises } = await client.query(
          `SELECT id, LOWER(name) AS lower_name FROM custom_exercises WHERE user_id = $1`,
          [userId]
        );
        const customMap = new Map(customExercises.map((c) => [c.lower_name, c.id]));

        for (const [dateStr, sets] of byDate.entries()) {
          const startedAt = new Date(`${dateStr}T09:00:00Z`);
          const finishedAt = new Date(`${dateStr}T10:00:00Z`);
          const sessionClientId = crypto.randomUUID();

          // Create session
          const { rows: sessionRows } = await client.query(
            `INSERT INTO workout_sessions
               (id, user_id, client_id, status, started_at, finished_at, local_date)
             VALUES
               (gen_random_uuid(), $1, $2, 'finished', $3, $4, $5)
             RETURNING id`,
            [userId, sessionClientId, startedAt, finishedAt, dateStr]
          );
          const sessionId = sessionRows[0].id;

          // Insert exercise sets
          for (const s of sets) {
            const lowerName = s.exerciseName.toLowerCase();
            let exerciseId = null;
            let customExerciseId = null;

            if (standardMap.has(lowerName)) {
              exerciseId = standardMap.get(lowerName);
            } else if (customMap.has(lowerName)) {
              customExerciseId = customMap.get(lowerName);
            } else {
              // Create custom exercise for this user
              const newCustomId = crypto.randomUUID();
              const customClientId = crypto.randomUUID();
              await client.query(
                `INSERT INTO custom_exercises
                   (id, user_id, client_id, name)
                 VALUES ($1, $2, $3, $4)`,
                [newCustomId, userId, customClientId, s.exerciseName]
              );
              customMap.set(lowerName, newCustomId);
              customExerciseId = newCustomId;
            }

            const setClientId = crypto.randomUUID();
            await client.query(
              `INSERT INTO exercise_sets
                 (id, user_id, client_id, session_id, exercise_id, custom_exercise_id,
                  set_index, reps, weight_kg, rpe)
               VALUES
                 (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                userId,
                setClientId,
                sessionId,
                exerciseId,
                customExerciseId,
                s.setNumber - 1, // 0-indexed set_index
                s.reps,
                s.weightKg,
                s.rpe
              ]
            );
          }
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }

      // Evict preview once committed
      previewCache.delete(id);

      return res.status(202).json({
        id,
        kind: 'export',
        status: 'done',
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
