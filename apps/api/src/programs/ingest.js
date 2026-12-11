import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';
import { pool } from '../db/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PROGRAMS_DIR = path.resolve(__dirname, '../../../../content/programs');

const programSchema = z.object({
  slug: z.string().min(2).max(100),
  name: z.string().min(2).max(150),
  weeks: z.number().int().min(1).max(24),
  equipment: z.array(z.string()).default([]),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  description: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  definition: z.object({
    schedule: z.array(
      z.object({
        week: z.number().int().min(1),
        days: z.array(
          z.object({
            day: z.number().int().min(1),
            items: z.array(
              z.object({
                exerciseSlug: z.string().optional(),
                exerciseId: z.string().uuid().optional(),
                section: z.enum(['warmup', 'main', 'cooldown', 'prehab']).default('main'),
                prescription: z.object({
                  sets: z.number().int().min(1).max(20),
                  reps: z.number().int().min(1).max(100).optional(),
                  durationSeconds: z.number().int().min(1).max(3600).optional(),
                  restSeconds: z.number().int().min(0).max(600).default(90),
                  rpe: z.number().min(1).max(10).optional()
                }),
                tempo: z.string().optional(),
                cues: z.array(z.string()).optional()
              })
            )
          })
        )
      })
    )
  })
});

/**
 * Ingests all program YAML files from directory into PostgreSQL.
 */
export async function ingestPrograms(options = {}) {
  const directoryPath = options.directoryPath || DEFAULT_PROGRAMS_DIR;
  const client = await pool.connect();

  const results = {
    total: 0,
    inserted: 0,
    updated: 0,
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

    // Load existing exercises for slug -> id mapping
    const exRes = await client.query('SELECT id, slug FROM exercises');
    const slugToId = new Map(exRes.rows.map((r) => [r.slug, r.id]));

    await client.query('BEGIN');

    for (const file of files) {
      const filePath = path.join(directoryPath, file);
      const rawContent = fs.readFileSync(filePath, 'utf8');

      let parsed;
      try {
        parsed = YAML.parse(rawContent);
      } catch (err) {
        results.errors.push({ file, error: `YAML parse error: ${err.message}` });
        continue;
      }

      const parseResult = programSchema.safeParse(parsed);
      if (!parseResult.success) {
        results.errors.push({ file, error: parseResult.error.message });
        continue;
      }

      const program = parseResult.data;

      // Populate exerciseId for items if exerciseSlug matches an existing exercise
      const resolvedSchedule = program.definition.schedule.map((w) => ({
        ...w,
        days: w.days.map((d) => ({
          ...d,
          items: d.items.map((i) => {
            const exerciseId =
              i.exerciseId || (i.exerciseSlug ? slugToId.get(i.exerciseSlug) : null);
            return {
              ...i,
              exerciseId: exerciseId || null
            };
          })
        }))
      }));

      const finalDefinition = {
        ...program.definition,
        description: program.description || null,
        schedule: resolvedSchedule
      };

      const upsertRes = await client.query(
        `INSERT INTO programs (slug, name, weeks, equipment, level, definition, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO UPDATE
         SET name = EXCLUDED.name,
             weeks = EXCLUDED.weeks,
             equipment = EXCLUDED.equipment,
             level = EXCLUDED.level,
             definition = EXCLUDED.definition,
             status = EXCLUDED.status
         RETURNING (xmax = 0) AS is_insert`,
        [
          program.slug,
          program.name,
          program.weeks,
          program.equipment,
          program.level,
          JSON.stringify(finalDefinition),
          program.status
        ]
      );

      if (upsertRes.rows[0].is_insert) {
        results.inserted++;
      } else {
        results.updated++;
      }
    }

    await client.query('COMMIT');
    return results;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Standalone execution support
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  ingestPrograms()
    .then((res) => {
      console.log('Programs ingestion completed:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Programs ingestion failed:', err);
      process.exit(1);
    });
}
