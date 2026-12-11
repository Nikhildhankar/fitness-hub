import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { validateExerciseContent } from '../src/exercises/schema.js';
import { ingestExercises } from '../src/exercises/ingest.js';
import { pool } from '../src/db/db.js';

describe('Exercise Catalog & Tagging Ingestion (WORK-01, WORK-02, INJ-02)', () => {
  let client;

  beforeAll(async () => {
    client = await pool.connect();
  });

  afterAll(async () => {
    if (client) {
      client.release();
    }
  });

  describe('Schema Validation & Automatic Hiding Rules (PRD W2, I2)', () => {
    it('accepts a valid exercise with complete fields, >= 3 mistakes, and valid tags', () => {
      const valid = {
        slug: 'test-pushup',
        name: 'Test Pushup',
        difficulty: 1,
        equipment: ['bodyweight'],
        places: ['home', 'gym'],
        movement_pattern: 'push',
        primary_muscles: ['chest'],
        secondary_muscles: ['triceps'],
        steps: ['Get into plank', 'Lower chest to floor', 'Push back up'],
        mistakes: ['Sagging lower back', 'Flaring elbows', 'Craning neck'],
        cues: ['Keep body straight', 'Screw hands into floor'],
        tempo: '2-0-1-0',
        default_prescription: { sets: 3, reps: 10 },
        is_loaded: false,
        status: 'published',
        reviewer: {
          name: 'Dr. Test Reviewer',
          credential: 'PT, DPT'
        },
        reviewed_on: '2026-01-01',
        aliases: ['Pushup'],
        body_regions: [
          { region: 'chest', region_role: 'primary' },
          { region: 'shoulder_l', region_role: 'secondary' }
        ],
        stress_tags: ['isometric_hold']
      };

      const result = validateExerciseContent(valid);
      expect(result.isValid).toBe(true);
      expect(result.isHiding).toBe(false);
      expect(result.status).toBe('published');
    });

    it('rejects invalid body region enums', () => {
      const invalid = {
        slug: 'test-bad-region',
        name: 'Test Bad Region',
        difficulty: 1,
        movement_pattern: 'push',
        primary_muscles: ['chest'],
        steps: ['Step 1'],
        mistakes: ['M1', 'M2', 'M3'],
        cues: ['Cue 1'],
        body_regions: [{ region: 'imaginary_joint', region_role: 'primary' }],
        stress_tags: ['overhead']
      };

      const result = validateExerciseContent(invalid);
      expect(result.isValid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('rejects invalid stress tag enums', () => {
      const invalid = {
        slug: 'test-bad-stress',
        name: 'Test Bad Stress',
        difficulty: 1,
        movement_pattern: 'push',
        primary_muscles: ['chest'],
        steps: ['Step 1'],
        mistakes: ['M1', 'M2', 'M3'],
        cues: ['Cue 1'],
        body_regions: [{ region: 'chest', region_role: 'primary' }],
        stress_tags: ['non_existent_stress_tag']
      };

      const result = validateExerciseContent(invalid);
      expect(result.isValid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('automatically downgrades status to draft if mistakes < 3 (PRD W2)', () => {
      const incomplete = {
        slug: 'test-few-mistakes',
        name: 'Test Few Mistakes',
        difficulty: 1,
        movement_pattern: 'push',
        primary_muscles: ['chest'],
        steps: ['Step 1'],
        mistakes: ['Only one mistake'], // < 3 mistakes
        cues: ['Cue 1'],
        status: 'published',
        body_regions: [{ region: 'chest', region_role: 'primary' }],
        stress_tags: ['isometric_hold']
      };

      const result = validateExerciseContent(incomplete);
      expect(result.isHiding).toBe(true);
      expect(result.status).toBe('draft');
      expect(result.reasons).toContain('At least 3 common mistakes are required (PRD W2)');
    });

    it('automatically downgrades status to draft if body regions or stress tags are empty (PRD I2)', () => {
      const untagged = {
        slug: 'test-untagged',
        name: 'Test Untagged',
        difficulty: 1,
        movement_pattern: 'push',
        primary_muscles: ['chest'],
        steps: ['Step 1'],
        mistakes: ['M1', 'M2', 'M3'],
        cues: ['Cue 1'],
        status: 'published',
        body_regions: [], // empty!
        stress_tags: [] // empty!
      };

      const result = validateExerciseContent(untagged);
      expect(result.isHiding).toBe(true);
      expect(result.status).toBe('draft');
      expect(result.reasons).toContain('At least one body region tag is required (PRD I2)');
      expect(result.reasons).toContain('At least one stress tag is required (PRD I2)');
    });
  });

  describe('Database Ingestion Engine (apps/api/src/exercises/ingest.js)', () => {
    it('ingests seed directory into PostgreSQL successfully', async () => {
      const result = await ingestExercises();
      expect(result.total).toBeGreaterThanOrEqual(7);
      expect(result.errors).toHaveLength(0);
      expect(result.hidden).toBeGreaterThanOrEqual(1); // incomplete-exercise.yaml should be hidden

      // Verify published exercises exist
      const published = await client.query(
        "SELECT * FROM exercises WHERE slug = 'barbell-back-squat'"
      );
      expect(published.rows).toHaveLength(1);
      const squat = published.rows[0];
      expect(squat.status).toBe('published');
      expect(squat.name).toBe('Barbell Back Squat');
      expect(squat.movement_pattern).toBe('squat');
      expect(squat.reviewer_id).not.toBeNull();
      expect(squat.content_hash).not.toBeNull();

      // Verify incomplete exercise was downgraded to draft (hidden)
      const draft = await client.query(
        "SELECT * FROM exercises WHERE slug = 'incomplete-exercise'"
      );
      expect(draft.rows).toHaveLength(1);
      expect(draft.rows[0].status).toBe('draft');

      // Verify exercise_alias populated
      const aliases = await client.query(
        'SELECT alias FROM exercise_alias WHERE exercise_id = $1 ORDER BY alias',
        [squat.id]
      );
      const aliasNames = aliases.rows.map((r) => r.alias);
      expect(aliasNames).toContain('Back Squat');
      expect(aliasNames).toContain('Barbell Squat');

      // Verify exercise_tag populated with both regions and stress tags
      const tags = await client.query(
        'SELECT region, region_role, stress_tag FROM exercise_tag WHERE exercise_id = $1',
        [squat.id]
      );
      const regions = tags.rows.filter((r) => r.region !== null).map((r) => r.region);
      const stressTags = tags.rows.filter((r) => r.stress_tag !== null).map((r) => r.stress_tag);

      expect(regions).toContain('knee_l');
      expect(regions).toContain('knee_r');
      expect(regions).toContain('hip_l');
      expect(stressTags).toContain('axial_load');
      expect(stressTags).toContain('deep_knee_flexion');
    });

    it('is idempotent: running ingestion again updates rows without creating duplicates', async () => {
      const secondRun = await ingestExercises();
      expect(secondRun.errors).toHaveLength(0);
      expect(secondRun.inserted).toBe(0); // All were already present, so 0 newly inserted
      expect(secondRun.updated).toBeGreaterThanOrEqual(7);

      // Verify count did not duplicate
      const squatCount = await client.query(
        "SELECT count(*) FROM exercises WHERE slug = 'barbell-back-squat'"
      );
      expect(parseInt(squatCount.rows[0].count, 10)).toBe(1);
    });
  });
});
