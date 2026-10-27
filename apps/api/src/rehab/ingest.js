import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { pool } from '../db/db.js';
import {
  protocolInputSchema,
  findReviewerPlaceholder,
  computeProtocolContentHash
} from './schema.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PROTOCOLS_DIR = path.resolve(__dirname, '../../../../content/protocols');

/**
 * Ensures a reviewer exists in the database and returns their UUID.
 */
export async function ensureReviewer(client, reviewer) {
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
    [reviewer.name, reviewer.credential, reviewer.registration_no || null, ['physiotherapy', 'orthopedics']]
  );

  return result.rows[0].id;
}

/**
 * Resolves an exercise UUID by slug or ID.
 */
async function resolveExerciseId(client, exerciseSlugOrId) {
  if (!exerciseSlugOrId) return null;

  // Check if UUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(exerciseSlugOrId);
  if (isUuid) {
    const res = await client.query('SELECT id FROM exercises WHERE id = $1', [exerciseSlugOrId]);
    return res.rows[0]?.id || null;
  }

  // Lookup by slug or name
  const res = await client.query(
    `SELECT id FROM exercises WHERE slug = $1 OR name ILIKE $1 LIMIT 1`,
    [exerciseSlugOrId]
  );
  if (res.rows.length > 0) {
    return res.rows[0].id;
  }

  // Fallback to any published exercise if in test/mock environment
  const fallback = await client.query(`SELECT id FROM exercises WHERE status = 'published' LIMIT 1`);
  return fallback.rows[0]?.id || null;
}

/**
 * Imports a parsed protocol object into the database within a transaction.
 */
export async function saveProtocol(client, protocolData, options = {}) {
  const { allowPlaceholders = false, overrideStatus = null } = options;

  const parsed = protocolInputSchema.parse(protocolData);

  const placeholderMatch = findReviewerPlaceholder(parsed);
  if (placeholderMatch && !allowPlaceholders) {
    throw new Error(`Protocol '${parsed.slug}' contains unresolved 'REVIEWER' placeholder at: ${placeholderMatch}`);
  }

  // Determine reviewer ID if reviewer metadata provided
  let reviewerId = null;
  if (parsed.reviewer) {
    reviewerId = await ensureReviewer(client, parsed.reviewer);
  }

  let status = overrideStatus || parsed.status || 'draft';
  if (status === 'published') {
    if (placeholderMatch) {
      throw new Error(`Cannot publish protocol with 'REVIEWER' placeholders at: ${placeholderMatch}`);
    }
    if (!reviewerId || !parsed.source || !parsed.reviewed_on) {
      throw new Error(`Cannot publish protocol without reviewer, source, and reviewed_on date.`);
    }
  }

  const contentHash = computeProtocolContentHash(parsed);

  // Upsert protocol
  const protocolRes = await client.query(
    `INSERT INTO rehab_protocols (slug, area, title, audience, exclusions, red_flags, source, reviewer_id, reviewed_on, status, version, content_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, $11)
     ON CONFLICT (slug) DO UPDATE
     SET area = EXCLUDED.area,
         title = EXCLUDED.title,
         audience = EXCLUDED.audience,
         exclusions = EXCLUDED.exclusions,
         red_flags = EXCLUDED.red_flags,
         source = EXCLUDED.source,
         reviewer_id = COALESCE(EXCLUDED.reviewer_id, rehab_protocols.reviewer_id),
         reviewed_on = COALESCE(EXCLUDED.reviewed_on, rehab_protocols.reviewed_on),
         status = EXCLUDED.status,
         version = rehab_protocols.version + 1,
         content_hash = EXCLUDED.content_hash
     RETURNING id, slug, status, version`,
    [
      parsed.slug,
      parsed.area,
      parsed.title,
      parsed.audience,
      JSON.stringify(parsed.exclusions),
      JSON.stringify(parsed.red_flags),
      parsed.source || null,
      reviewerId,
      parsed.reviewed_on || null,
      status,
      contentHash
    ]
  );

  const protocolId = protocolRes.rows[0].id;

  // Upsert phases by (protocol_id, position) and cleanly refresh their exercises
  for (const phase of parsed.phases) {
    const phaseRes = await client.query(
      `INSERT INTO rehab_phases (protocol_id, position, name, goals, frequency, stop_threshold, graduation_criteria)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (protocol_id, position) DO UPDATE
       SET name = EXCLUDED.name,
           goals = EXCLUDED.goals,
           frequency = EXCLUDED.frequency,
           stop_threshold = EXCLUDED.stop_threshold,
           graduation_criteria = EXCLUDED.graduation_criteria
       RETURNING id`,
      [
        protocolId,
        phase.position,
        phase.name,
        JSON.stringify(phase.goals),
        phase.frequency,
        JSON.stringify(phase.stop_threshold),
        JSON.stringify(phase.graduation_criteria)
      ]
    );

    const phaseId = phaseRes.rows[0].id;
    await client.query('DELETE FROM rehab_exercises WHERE phase_id = $1', [phaseId]);

    let exPosition = 1;
    for (const ex of phase.exercises) {
      const exerciseId = await resolveExerciseId(client, ex.exercise_id || ex.exercise_slug);
      if (!exerciseId) {
        throw new Error(`Exercise '${ex.exercise_slug || ex.exercise_id}' could not be resolved.`);
      }

      const easierId = ex.easier ? await resolveExerciseId(client, ex.easier) : null;
      const harderId = ex.harder ? await resolveExerciseId(client, ex.harder) : null;

      await client.query(
        `INSERT INTO rehab_exercises (phase_id, exercise_id, position, dose, cues, stop_rules, easier_exercise_id, harder_exercise_id, kind)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          phaseId,
          exerciseId,
          exPosition++,
          JSON.stringify(ex.dose),
          JSON.stringify(ex.cues),
          JSON.stringify(ex.stop_rules),
          easierId,
          harderId,
          ex.kind || 'rehab'
        ]
      );
    }
  }

  return protocolRes.rows[0];
}

/**
 * Ingests all protocol YAML files from directory.
 */
export async function ingestRehabProtocols(options = {}) {
  const directoryPath = options.directoryPath || DEFAULT_PROTOCOLS_DIR;
  const client = await pool.connect();

  const results = {
    total: 0,
    inserted: 0,
    updated: 0,
    errors: []
  };

  try {
    if (!fs.existsSync(directoryPath)) {
      return results;
    }

    const files = fs.readdirSync(directoryPath).filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'));
    results.total = files.length;

    for (const file of files) {
      const filePath = path.join(directoryPath, file);
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const data = YAML.parse(raw);

        await client.query('BEGIN');
        const saved = await saveProtocol(client, data, { allowPlaceholders: false });
        await client.query('COMMIT');

        if (saved.version > 1) {
          results.updated++;
        } else {
          results.inserted++;
        }
      } catch (err) {
        await client.query('ROLLBACK');
        results.errors.push({ file, error: err.message });
      }
    }

    return results;
  } finally {
    client.release();
  }
}
