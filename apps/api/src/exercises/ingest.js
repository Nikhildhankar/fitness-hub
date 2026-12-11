import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { pool } from '../db/db.js';
import { validateExerciseContent } from './schema.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CONTENT_DIR = path.resolve(__dirname, '../../../../content/exercises');

/**
 * Ensures a reviewer exists in the database and returns their UUID.
 */
async function ensureReviewer(client, reviewer) {
  if (!reviewer || !reviewer.name || !reviewer.credential) {
    return null;
  }

  const existing = await client.query(
    'SELECT id FROM reviewers WHERE name = $1 AND credential = $2 LIMIT 1',
    [reviewer.name, reviewer.credential]
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].id;
  }

  const result = await client.query(
    `INSERT INTO reviewers (name, credential, registration_no, scope, active)
     VALUES ($1, $2, $3, $4, true)
     RETURNING id`,
    [
      reviewer.name,
      reviewer.credential,
      reviewer.registration_no || null,
      ['physiotherapy', 'orthopedics']
    ]
  );

  return result.rows[0].id;
}

/**
 * Ingests all exercise YAML files from directoryPath into PostgreSQL.
 */
export async function ingestExercises(options = {}) {
  const directoryPath = options.directoryPath || DEFAULT_CONTENT_DIR;
  const client = await pool.connect();

  const results = {
    total: 0,
    inserted: 0,
    updated: 0,
    hidden: 0,
    errors: []
  };

  try {
    if (!fs.existsSync(directoryPath)) {
      throw new Error(`Directory not found: ${directoryPath}`);
    }

    const files = fs
      .readdirSync(directoryPath)
      .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'));
    results.total = files.length;

    await client.query('BEGIN');

    for (const file of files) {
      const filePath = path.join(directoryPath, file);
      const rawContent = fs.readFileSync(filePath, 'utf8');
      const contentHash = crypto.createHash('sha256').update(rawContent).digest();

      let parsed;
      try {
        parsed = YAML.parse(rawContent);
      } catch (err) {
        results.errors.push({ file, error: `YAML parse error: ${err.message}` });
        continue;
      }

      const validation = validateExerciseContent(parsed);
      const exercise = validation.exercise || parsed;

      // Enforcement of hiding rules (PRD W2, I2)
      let status = exercise.status || 'draft';
      if (!validation.isValid || validation.isHiding) {
        status = 'draft';
        results.hidden += 1;
      }

      let reviewerId = null;
      let reviewedOn = null;
      if (status === 'published' && exercise.reviewer) {
        reviewerId = await ensureReviewer(client, exercise.reviewer);
        reviewedOn = exercise.reviewed_on || new Date().toISOString().split('T')[0];
      }

      // Check for status vs reviewer constraint
      if (status === 'published' && (!reviewerId || !reviewedOn)) {
        status = 'draft';
        reviewerId = null;
        reviewedOn = null;
      }

      // Upsert into exercises table
      const upsertSql = `
        INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern,
          primary_muscles, secondary_muscles, steps, mistakes, cues, tempo,
          default_prescription, is_loaded, status, reviewer_id, reviewed_on,
          content_hash
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
        )
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          difficulty = EXCLUDED.difficulty,
          equipment = EXCLUDED.equipment,
          places = EXCLUDED.places,
          movement_pattern = EXCLUDED.movement_pattern,
          primary_muscles = EXCLUDED.primary_muscles,
          secondary_muscles = EXCLUDED.secondary_muscles,
          steps = EXCLUDED.steps,
          mistakes = EXCLUDED.mistakes,
          cues = EXCLUDED.cues,
          tempo = EXCLUDED.tempo,
          default_prescription = EXCLUDED.default_prescription,
          is_loaded = EXCLUDED.is_loaded,
          status = EXCLUDED.status,
          reviewer_id = EXCLUDED.reviewer_id,
          reviewed_on = EXCLUDED.reviewed_on,
          content_hash = EXCLUDED.content_hash,
          version = exercises.version + 1
        RETURNING id, (xmax = 0) AS is_inserted;
      `;

      const values = [
        exercise.slug,
        exercise.name,
        exercise.difficulty,
        exercise.equipment || [],
        exercise.places || [],
        exercise.movement_pattern,
        exercise.primary_muscles || [],
        exercise.secondary_muscles || [],
        JSON.stringify(exercise.steps || []),
        JSON.stringify(exercise.mistakes || []),
        JSON.stringify(exercise.cues || []),
        exercise.tempo || null,
        exercise.default_prescription ? JSON.stringify(exercise.default_prescription) : null,
        Boolean(exercise.is_loaded),
        status,
        reviewerId,
        reviewedOn,
        contentHash
      ];

      const res = await client.query(upsertSql, values);
      const exerciseId = res.rows[0].id;
      if (res.rows[0].is_inserted) {
        results.inserted += 1;
      } else {
        results.updated += 1;
      }

      // Update exercise_alias
      await client.query('DELETE FROM exercise_alias WHERE exercise_id = $1', [exerciseId]);
      if (Array.isArray(exercise.aliases) && exercise.aliases.length > 0) {
        for (const alias of exercise.aliases) {
          if (alias && alias.trim()) {
            await client.query(
              'INSERT INTO exercise_alias (exercise_id, alias, locale) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
              [exerciseId, alias.trim(), 'en']
            );
          }
        }
      }

      // Update exercise_tag
      await client.query('DELETE FROM exercise_tag WHERE exercise_id = $1', [exerciseId]);

      // Insert body region tags
      if (Array.isArray(exercise.body_regions)) {
        for (const br of exercise.body_regions) {
          if (br.region && br.region_role) {
            await client.query(
              'INSERT INTO exercise_tag (exercise_id, region, region_role, stress_tag) VALUES ($1, $2, $3, NULL)',
              [exerciseId, br.region, br.region_role]
            );
          }
        }
      }

      // Insert stress tags
      if (Array.isArray(exercise.stress_tags)) {
        for (const st of exercise.stress_tags) {
          if (st) {
            await client.query(
              'INSERT INTO exercise_tag (exercise_id, region, region_role, stress_tag) VALUES ($1, NULL, NULL, $2)',
              [exerciseId, st]
            );
          }
        }
      }
    }

    await client.query('COMMIT');
    return results;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Run directly from CLI if invoked directly
if (process.argv[1] === __filename) {
  ingestExercises()
    .then((res) => {
      console.log('Exercise ingestion complete:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Exercise ingestion failed:', err);
      process.exit(1);
    });
}
