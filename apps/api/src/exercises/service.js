import { pool } from '../db/db.js';

/**
 * Encodes cursor as base64 string.
 */
function encodeCursor(name, id) {
  return Buffer.from(JSON.stringify({ name, id })).toString('base64url');
}

/**
 * Decodes base64 string cursor.
 */
function decodeCursor(cursorStr) {
  try {
    const raw = Buffer.from(cursorStr, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === 'string' && typeof parsed.id === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Lists published exercises with high-performance filters and cursor-based pagination.
 */
export async function listExercises(params = {}) {
  const {
    q,
    muscle,
    equipment,
    difficulty,
    pattern,
    place,
    cursor,
    limit = 25
  } = params;

  const client = await pool.connect();

  try {
    const conditions = ["e.status = 'published'"];
    const values = [];
    let paramIndex = 1;

    if (q && q.trim()) {
      const searchTerm = `%${q.trim()}%`;
      values.push(searchTerm);
      conditions.push(`(
        e.name ILIKE $${paramIndex}
        OR EXISTS (
          SELECT 1 FROM exercise_alias ea
          WHERE ea.exercise_id = e.id AND ea.alias ILIKE $${paramIndex}
        )
      )`);
      paramIndex += 1;
    }

    if (muscle && muscle.trim()) {
      values.push(muscle.trim());
      conditions.push(`($${paramIndex} = ANY(e.primary_muscles) OR $${paramIndex} = ANY(e.secondary_muscles))`);
      paramIndex += 1;
    }

    if (equipment && equipment.trim()) {
      values.push(equipment.trim());
      conditions.push(`$${paramIndex} = ANY(e.equipment)`);
      paramIndex += 1;
    }

    if (difficulty !== undefined && difficulty !== null) {
      values.push(Number(difficulty));
      conditions.push(`e.difficulty = $${paramIndex}`);
      paramIndex += 1;
    }

    if (pattern && pattern.trim()) {
      values.push(pattern.trim());
      conditions.push(`e.movement_pattern = $${paramIndex}`);
      paramIndex += 1;
    }

    if (place && place.trim()) {
      values.push(place.trim());
      conditions.push(`$${paramIndex} = ANY(e.places)`);
      paramIndex += 1;
    }

    // Cursor pagination: (name, id) > ($cursorName, $cursorId)
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        values.push(decoded.name, decoded.id);
        conditions.push(`(e.name, e.id) > ($${paramIndex}, $${paramIndex + 1})`);
        paramIndex += 2;
      }
    }

    const pageSize = Math.min(Math.max(Number(limit) || 25, 1), 100);
    values.push(pageSize + 1);
    const limitParam = paramIndex;

    const querySql = `
      SELECT
        e.id,
        e.slug,
        e.name,
        e.difficulty,
        e.equipment,
        e.places,
        e.movement_pattern AS "movementPattern",
        e.primary_muscles AS "primaryMuscles"
      FROM exercises e
      WHERE ${conditions.join(' AND ')}
      ORDER BY e.name ASC, e.id ASC
      LIMIT $${limitParam}
    `;

    const { rows } = await client.query(querySql, values);

    let nextCursor = null;
    let items = rows;

    if (rows.length > pageSize) {
      const nextItem = rows[pageSize - 1];
      nextCursor = encodeCursor(nextItem.name, nextItem.id);
      items = rows.slice(0, pageSize);
    }

    const formattedItems = items.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      difficulty: r.difficulty,
      equipment: r.equipment || [],
      places: r.places || [],
      movementPattern: r.movementPattern,
      primaryMuscles: r.primaryMuscles || [],
      thumbnailUrl: null,
      injuryEffect: {
        action: 'allow',
        reasons: []
      }
    }));

    return {
      items: formattedItems,
      nextCursor
    };
  } finally {
    client.release();
  }
}

/**
 * Gets complete ExerciseDetail for a single published exercise.
 */
export async function getExerciseById(id) {
  const client = await pool.connect();

  try {
    const exerciseSql = `
      SELECT
        e.id,
        e.slug,
        e.name,
        e.difficulty,
        e.equipment,
        e.places,
        e.movement_pattern AS "movementPattern",
        e.primary_muscles AS "primaryMuscles",
        e.secondary_muscles AS "secondaryMuscles",
        e.steps,
        e.mistakes,
        e.cues,
        e.tempo,
        e.is_loaded AS "isLoaded",
        e.status
      FROM exercises e
      WHERE e.id = $1 AND e.status = 'published'
      LIMIT 1
    `;

    const { rows } = await client.query(exerciseSql, [id]);
    if (rows.length === 0) {
      return null;
    }

    const ex = rows[0];

    // Fetch tags
    const tagsSql = `
      SELECT region, region_role, stress_tag
      FROM exercise_tag
      WHERE exercise_id = $1
    `;
    const tagRes = await client.query(tagsSql, [id]);

    const bodyRegions = [];
    const stressTags = [];

    for (const tag of tagRes.rows) {
      if (tag.region) {
        bodyRegions.push(tag.region);
      }
      if (tag.stress_tag) {
        stressTags.push(tag.stress_tag);
      }
    }

    return {
      id: ex.id,
      slug: ex.slug,
      name: ex.name,
      difficulty: ex.difficulty,
      equipment: ex.equipment || [],
      places: ex.places || [],
      movementPattern: ex.movementPattern,
      primaryMuscles: ex.primaryMuscles || [],
      secondaryMuscles: ex.secondaryMuscles || [],
      steps: Array.isArray(ex.steps) ? ex.steps : JSON.parse(ex.steps || '[]'),
      mistakes: Array.isArray(ex.mistakes) ? ex.mistakes : JSON.parse(ex.mistakes || '[]'),
      cues: Array.isArray(ex.cues) ? ex.cues : JSON.parse(ex.cues || '[]'),
      tempo: ex.tempo || null,
      bodyRegions,
      stressTags,
      isLoaded: Boolean(ex.isLoaded),
      thumbnailUrl: null,
      media: [],
      alternatives: [],
      injuryEffect: {
        action: 'allow',
        reasons: []
      }
    };
  } finally {
    client.release();
  }
}
