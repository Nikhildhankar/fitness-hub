import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { ingestExercises } from '../src/exercises/ingest.js';

describe('Exercise Search, Filtering & Latency Benchmark (WORK-01, WORK-02, TASKS T3.2)', () => {
  let client;
  let testUser;
  let authCookie;
  let publishedSquatId;

  beforeAll(async () => {
    client = await pool.connect();

    // Ensure seed exercises are ingested
    await ingestExercises();

    // Create test user and session
    const pwdHash = await hashPassword('SearchTestPass123!');
    const userRes = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('exercise_search_test@test.local', $1, 'user', $2)
       RETURNING id, email`,
      [pwdHash, Buffer.from('mock_encrypted_dob_bytes')]
    );
    testUser = userRes.rows[0];

    const session = await createSession(db, testUser.id, { ip: '127.0.0.1' });
    authCookie = `session_id=${session.sessionToken}`;

    const squatRes = await client.query(
      "SELECT id FROM exercises WHERE slug = 'barbell-back-squat'"
    );
    publishedSquatId = squatRes.rows[0].id;
  });

  afterAll(async () => {
    if (client && testUser) {
      await client.query('DELETE FROM users WHERE id = $1', [testUser.id]);
      client.release();
    }
  });

  describe('Authorization & Error Handling', () => {
    it('rejects unauthenticated requests to GET /api/v1/exercises with 401', async () => {
      const res = await request(app).get('/api/v1/exercises');
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid query parameters with 400 validation error', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?difficulty=99')
        .set('Cookie', authCookie);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });

    it('returns 404 for unknown exercise ID', async () => {
      const res = await request(app)
        .get('/api/v1/exercises/00000000-0000-0000-0000-000000000000')
        .set('Cookie', authCookie);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });
  });

  describe('Search & Filter Capabilities', () => {
    it('filters exercises by movement pattern', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?pattern=squat')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      for (const item of res.body.items) {
        expect(item.movementPattern).toBe('squat');
      }
    });

    it('filters exercises by equipment', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?equipment=barbell')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      for (const item of res.body.items) {
        expect(item.equipment).toContain('barbell');
      }
    });

    it('filters exercises by muscle', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?muscle=chest')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      for (const item of res.body.items) {
        expect(item.primaryMuscles).toContain('chest');
      }
    });

    it('searches exercises by text query matching name or alias', async () => {
      // Search by partial name
      const resName = await request(app)
        .get('/api/v1/exercises?q=back%20squat')
        .set('Cookie', authCookie);

      expect(resName.status).toBe(200);
      expect(resName.body.items.length).toBeGreaterThanOrEqual(1);
      expect(resName.body.items[0].slug).toBe('barbell-back-squat');

      // Search by alias "RDL"
      const resAlias = await request(app).get('/api/v1/exercises?q=RDL').set('Cookie', authCookie);

      expect(resAlias.status).toBe(200);
      expect(resAlias.body.items.length).toBeGreaterThanOrEqual(1);
      expect(resAlias.body.items[0].slug).toBe('romanian-deadlift');
    });

    it('strictly excludes draft / incomplete exercises from library search', async () => {
      const res = await request(app)
        .get('/api/v1/exercises?q=incomplete')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(0);
    });

    it('supports cursor-based pagination without skipping or duplicating items', async () => {
      // Page 1 with limit 2
      const page1 = await request(app).get('/api/v1/exercises?limit=2').set('Cookie', authCookie);

      expect(page1.status).toBe(200);
      expect(page1.body.items).toHaveLength(2);
      expect(page1.body.nextCursor).not.toBeNull();

      // Page 2 using nextCursor
      const page2 = await request(app)
        .get(`/api/v1/exercises?limit=2&cursor=${encodeURIComponent(page1.body.nextCursor)}`)
        .set('Cookie', authCookie);

      expect(page2.status).toBe(200);
      expect(page2.body.items).toHaveLength(2);

      // Verify no overlap between page 1 and page 2
      const ids1 = new Set(page1.body.items.map((i) => i.id));
      for (const item of page2.body.items) {
        expect(ids1.has(item.id)).toBe(false);
      }
    });

    it('returns full ExerciseDetail with tags, steps, mistakes, cues and tempo', async () => {
      const res = await request(app)
        .get(`/api/v1/exercises/${publishedSquatId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(publishedSquatId);
      expect(res.body.name).toBe('Barbell Back Squat');
      expect(res.body.steps.length).toBeGreaterThanOrEqual(1);
      expect(res.body.mistakes.length).toBeGreaterThanOrEqual(3);
      expect(res.body.cues.length).toBeGreaterThanOrEqual(1);
      expect(res.body.bodyRegions).toContain('knee_l');
      expect(res.body.stressTags).toContain('axial_load');
      expect(res.body.injuryEffect).toEqual({ action: 'allow', reasons: [] });
    });
  });

  describe('Performance: p95 < 300 ms across 1,000+ items (PRD W1, TASKS T3.2)', () => {
    let syntheticReviewerId;

    beforeAll(async () => {
      // Create synthetic reviewer
      const revRes = await client.query(
        `INSERT INTO reviewers (name, credential, scope, active)
         VALUES ('Benchmark Reviewer', 'PT, DPT', '{physiotherapy}', true)
         RETURNING id`
      );
      syntheticReviewerId = revRes.rows[0].id;

      // Bulk insert 1,000 synthetic exercises
      const count = 1000;
      const patterns = [
        'push',
        'pull',
        'squat',
        'hinge',
        'carry',
        'core',
        'mobility',
        'stretch',
        'cardio'
      ];
      const equipments = [['barbell'], ['dumbbell'], ['kettlebell'], ['bodyweight'], ['cable']];
      const muscles = [['chest'], ['back'], ['quadriceps'], ['hamstrings'], ['shoulders']];

      const queryChunks = [];
      const values = [];

      for (let i = 1; i <= count; i++) {
        const offset = (i - 1) * 11;
        queryChunks.push(
          `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11})`
        );

        values.push(
          `syn-exercise-${i}`,
          `Synthetic Exercise ${i} Power Movement`,
          (i % 5) + 1,
          equipments[i % equipments.length],
          ['gym'],
          patterns[i % patterns.length],
          muscles[i % muscles.length],
          JSON.stringify(['Step 1', 'Step 2']),
          JSON.stringify(['Mistake 1', 'Mistake 2', 'Mistake 3']),
          JSON.stringify(['Cue 1', 'Cue 2']),
          'published'
        );
      }

      await client.query(
        `INSERT INTO exercises (
          slug, name, difficulty, equipment, places, movement_pattern, primary_muscles,
          steps, mistakes, cues, status, reviewer_id, reviewed_on
        )
        SELECT
          t.slug, t.name, t.difficulty::smallint, t.equipment::text[], t.places::text[], t.movement_pattern, t.primary_muscles::text[],
          t.steps::jsonb, t.mistakes::jsonb, t.cues::jsonb, t.status::content_status,
          '${syntheticReviewerId}'::uuid, '2026-01-01'::date
        FROM (VALUES ${queryChunks.join(', ')}) AS t(
          slug, name, difficulty, equipment, places, movement_pattern, primary_muscles,
          steps, mistakes, cues, status
        )`,
        values
      );
    });

    afterAll(async () => {
      // Clean up synthetic exercises
      await client.query("DELETE FROM exercises WHERE slug LIKE 'syn-exercise-%'");
      await client.query('DELETE FROM reviewers WHERE id = $1', [syntheticReviewerId]);
    });

    it('meets p95 < 300 ms across 200 random search & filter queries', async () => {
      const searchTerms = ['Power', 'Movement', 'Exercise', '1', '2', '5', '9'];
      const patterns = ['push', 'pull', 'squat', 'hinge', 'core'];
      const muscles = ['chest', 'back', 'quadriceps', 'hamstrings'];

      const latencies = [];
      const iterations = 200;

      for (let i = 0; i < iterations; i++) {
        const q = searchTerms[i % searchTerms.length];
        const pattern = patterns[i % patterns.length];
        const muscle = muscles[i % muscles.length];

        const start = performance.now();
        const res = await request(app)
          .get(`/api/v1/exercises?q=${q}&pattern=${pattern}&muscle=${muscle}&limit=20`)
          .set('Cookie', authCookie);

        const duration = performance.now() - start;
        latencies.push(duration);

        expect(res.status).toBe(200);
      }

      latencies.sort((a, b) => a - b);
      const p95Index = Math.floor(latencies.length * 0.95);
      const p95Latency = latencies[p95Index];
      const p50Latency = latencies[Math.floor(latencies.length * 0.5)];

      console.log(`Exercise Search Benchmark (200 requests on 1,000+ items):`);
      console.log(`- Median (p50): ${p50Latency.toFixed(2)} ms`);
      console.log(`- 95th Percentile (p95): ${p95Latency.toFixed(2)} ms`);

      expect(p95Latency).toBeLessThan(300);
    });
  });
});
