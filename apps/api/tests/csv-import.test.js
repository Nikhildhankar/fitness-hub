import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { parseCsvText, validateWorkoutRows } from '../src/routes/imports.js';

describe('CSV Workout Import with Preview & Commit (PLAT-07)', () => {
  let client;
  let user;
  let cookie;
  let csrf;

  beforeAll(async () => {
    client = await pool.connect();
    const runId = Date.now();
    const pwdHash = await hashPassword('ImportCsvPass123!');

    const res = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`csv_import_${runId}@test.local`, pwdHash, Buffer.from('mock_dob')]
    );
    user = res.rows[0];
    await createUserKey(pool, user.id);

    const session = await createSession(db, user.id, { ip: '127.0.0.1' });
    cookie = `session_id=${session.sessionToken}`;
    csrf = session.csrfToken;
  });

  afterAll(async () => {
    if (client) {
      if (user) await client.query(`DELETE FROM users WHERE id = $1`, [user.id]);
      client.release();
    }
  });

  it('parseCsvText and validateWorkoutRows correctly identify valid and invalid rows', () => {
    const csv = `date,exercise_name,set_number,weight_kg,reps,rpe
2026-10-15,Barbell Bench Press,1,80,8,8
2026-10-15,,2,80,8,8
2026-10-16,Barbell Squat,1,-50,5,9
invalid-date,Barbell Squat,2,100,5,9
2026-10-17,Deadlift,1,120,5,15
2026-10-17,Deadlift,2,120,5,8.5`;

    const { rows } = parseCsvText(csv);
    expect(rows.length).toBe(6);

    const { valid, errors } = validateWorkoutRows(rows);
    expect(valid.length).toBe(2); // row 1 (Bench) and row 6 (Deadlift)
    expect(errors.length).toBe(4);

    expect(errors[0].row).toBe(2);
    expect(errors[0].issue).toContain('Missing exercise name');

    expect(errors[1].row).toBe(3);
    expect(errors[1].issue).toContain('Invalid weight');

    expect(errors[2].row).toBe(4);
    expect(errors[2].issue).toContain('Invalid date');

    expect(errors[3].row).toBe(5);
    expect(errors[3].issue).toContain('Invalid RPE');
  });

  it('POST /api/v1/imports/workouts generates preview with valid count and error report', async () => {
    const csvContent = `date,exercise_name,set_number,weight_kg,reps,rpe
2026-10-18,Incline Dumbbell Press,1,32,10,8
2026-10-18,Incline Dumbbell Press,2,32,9,8.5
2026-10-18,,3,32,8,9`;

    const res = await request(app)
      .post('/api/v1/imports/workouts')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ csv: csvContent });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.rows).toBe(3);
    expect(res.body.valid).toBe(2);
    expect(res.body.errors.length).toBe(1);
    expect(res.body.errors[0].row).toBe(3);
  });

  it('POST /api/v1/imports/workouts/:id/commit imports sessions and sets to database', async () => {
    const csvContent = `date,exercise_name,set_number,weight_kg,reps,rpe
2026-10-20,Overhead Press,1,50,8,7.5
2026-10-20,Overhead Press,2,50,8,8`;

    // 1. Get preview
    const previewRes = await request(app)
      .post('/api/v1/imports/workouts')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .send({ csv: csvContent });

    expect(previewRes.status).toBe(200);
    const previewId = previewRes.body.id;

    // 2. Commit import
    const commitRes = await request(app)
      .post(`/api/v1/imports/workouts/${previewId}/commit`)
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    expect(commitRes.status).toBe(202);
    expect(commitRes.body.status).toBe('done');

    // 3. Verify in database
    const { rows: sessions } = await pool.query(
      `SELECT * FROM workout_sessions WHERE user_id = $1 AND local_date = '2026-10-20'`,
      [user.id]
    );
    expect(sessions.length).toBe(1);

    const { rows: sets } = await pool.query(
      `SELECT * FROM exercise_sets WHERE session_id = $1 ORDER BY set_index ASC`,
      [sessions[0].id]
    );
    expect(sets.length).toBe(2);
    expect(Number(sets[0].weight_kg)).toBe(50);
    expect(sets[0].reps).toBe(8);
  });

  it('POST /api/v1/imports/workouts/:id/commit returns 404 for unknown or evicted preview ID', async () => {
    const res = await request(app)
      .post('/api/v1/imports/workouts/00000000-0000-0000-0000-000000000000/commit')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf);

    expect(res.status).toBe(404);
  });
});
