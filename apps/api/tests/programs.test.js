import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { ingestPrograms } from '../src/programs/ingest.js';

describe('Program Library & Personal Copies API (WORK-12, WORK-13)', () => {
  let client;
  let userA;
  let userB;
  let cookieA;
  let cookieB;
  let csrfA;
  let csrfB;
  let fullBodyProgram;
  let _upperLowerProgram;
  let startedUserProgramId;

  beforeAll(async () => {
    client = await pool.connect();
    const pwdHash = await hashPassword('ProgTestPass123!');
    const runId = Date.now();

    await client.query(`DELETE FROM users WHERE email LIKE 'prog_test_user_%'`);

    // Ingest programs from content directory
    await ingestPrograms();

    // Create User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`prog_test_user_a_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // Create User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`prog_test_user_b_${runId}@test.local`, pwdHash, Buffer.from('mock_dob_b')]
    );
    userB = resB.rows[0];
    await createUserKey(pool, userB.id);

    // Consents
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, granted, version)
       VALUES ($1, 'health_data', true, 1),
              ($2, 'health_data', true, 1)`,
      [userA.id, userB.id]
    );

    const sessionA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    cookieA = `session_id=${sessionA.sessionToken}`;
    csrfA = sessionA.csrfToken;

    const sessionB = await createSession(db, userB.id, { ip: '127.0.0.1' });
    cookieB = `session_id=${sessionB.sessionToken}`;
    csrfB = sessionB.csrfToken;

    // Fetch ingested programs
    const progRes = await client.query(
      `SELECT * FROM programs WHERE slug IN ('full-body-foundation', 'upper-lower-split')`
    );
    fullBodyProgram = progRes.rows.find(p => p.slug === 'full-body-foundation');
    _upperLowerProgram = progRes.rows.find(p => p.slug === 'upper-lower-split');
  });

  afterAll(async () => {
    if (client) {
      if (userA && userB) {
        await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA.id, userB.id]);
      }
      client.release();
    }
  });

  describe('Program Catalog Listing (WORK-12)', () => {
    it('lists published programs with equipment and level filtering', async () => {
      const res = await request(app)
        .get('/api/v1/programs?level=beginner')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.items).toBeInstanceOf(Array);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);

      const found = res.body.items.find(p => p.slug === 'full-body-foundation');
      expect(found).toBeDefined();
      expect(found.level).toBe('beginner');
      expect(found.weeks).toBe(4);
    });

    it('filters programs by equipment tag', async () => {
      const res = await request(app)
        .get('/api/v1/programs?equipment=barbell')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(2);
      expect(res.body.items.every(p => p.equipment.includes('barbell'))).toBe(true);
    });
  });

  describe('Program Detail & Form Cues / Tempo (WORK-12, WORK-13)', () => {
    it('returns program schedule with exercises, tempo, and form cues', async () => {
      const res = await request(app)
        .get(`/api/v1/programs/${fullBodyProgram.id}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.slug).toBe('full-body-foundation');
      expect(res.body.schedule).toBeInstanceOf(Array);
      expect(res.body.schedule.length).toBe(1);

      const week1 = res.body.schedule[0];
      expect(week1.week).toBe(1);
      expect(week1.days.length).toBeGreaterThanOrEqual(3);

      const day1 = week1.days[0];
      const squatItem = day1.items.find(i => i.exerciseSlug === 'barbell-back-squat');
      expect(squatItem).toBeDefined();
      expect(squatItem.tempo).toBe('3-1-1-0');
      expect(squatItem.cues).toBeInstanceOf(Array);
      expect(squatItem.cues.length).toBeGreaterThan(0);
    });
  });

  describe('Program Enrollment & Personal Copy Isolation (WORK-12)', () => {
    it('starts program, creating an isolated personal_definition clone in user_programs', async () => {
      const startRes = await request(app)
        .post(`/api/v1/programs/${fullBodyProgram.id}/start`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA);

      expect(startRes.status).toBe(201);
      expect(startRes.body.programId).toBe(fullBodyProgram.id);
      expect(startRes.body.currentWeek).toBe(1);
      expect(startRes.body.paused).toBe(false);
      expect(startRes.body.personalDefinition).toBeDefined();
      expect(startRes.body.personalDefinition.schedule).toBeDefined();

      startedUserProgramId = startRes.body.id;
    });

    it('retrieves active enrolled program for User A', async () => {
      const res = await request(app)
        .get('/api/v1/programs/active')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.activeProgram).toBeDefined();
      expect(res.body.activeProgram.id).toBe(startedUserProgramId);
      expect(res.body.activeProgram.program.slug).toBe('full-body-foundation');
    });

    it('customizes personal_definition without mutating master program definition', async () => {
      const originalProgRes = await pool.query(
        `SELECT definition FROM programs WHERE id = $1`,
        [fullBodyProgram.id]
      );
      const originalMasterDef = originalProgRes.rows[0].definition;

      // Update personal copy (e.g. advance to week 2 and modify custom note)
      const customizedDef = {
        ...originalMasterDef,
        customNotes: 'Customized for knee recovery',
      };

      const patchRes = await request(app)
        .patch('/api/v1/programs/active')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          currentWeek: 2,
          personalDefinition: customizedDef,
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.currentWeek).toBe(2);
      expect(patchRes.body.personalDefinition.customNotes).toBe('Customized for knee recovery');

      // Verify master program remains pristine
      const masterCheck = await pool.query(
        `SELECT definition FROM programs WHERE id = $1`,
        [fullBodyProgram.id]
      );
      expect(masterCheck.rows[0].definition.customNotes).toBeUndefined();
    });

    it('pauses and resumes user program', async () => {
      // Pause
      const pauseRes = await request(app)
        .patch(`/api/v1/user-programs/${startedUserProgramId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({ paused: true });

      expect(pauseRes.status).toBe(200);
      expect(pauseRes.body.paused).toBe(true);

      // Verify active program query returns null when paused
      const activeRes = await request(app)
        .get('/api/v1/programs/active')
        .set('Cookie', cookieA);

      expect(activeRes.status).toBe(200);
      expect(activeRes.body.activeProgram).toBeNull();

      // Resume
      const resumeRes = await request(app)
        .patch(`/api/v1/user-programs/${startedUserProgramId}`)
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({ paused: false });

      expect(resumeRes.status).toBe(200);
      expect(resumeRes.body.paused).toBe(false);
    });
  });

  describe('Multi-Tenant Isolation (SECURITY S-10, S-11)', () => {
    it('User B cannot view or modify User A user_programs (returns 404)', async () => {
      const getRes = await request(app)
        .get(`/api/v1/user-programs/${startedUserProgramId}`)
        .set('Cookie', cookieB);
      expect(getRes.status).toBe(404);

      const patchRes = await request(app)
        .patch(`/api/v1/user-programs/${startedUserProgramId}`)
        .set('Cookie', cookieB)
        .set('x-csrf-token', csrfB)
        .send({ paused: true });
      expect(patchRes.status).toBe(404);
    });
  });
});
