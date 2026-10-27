import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { pool, db } from '../src/db/db.js';
import { hashPassword } from '../src/auth/password.js';
import { createSession } from '../src/auth/sessions.js';
import { createUserKey } from '../src/crypto/user-keys.js';
import { ingestExercises } from '../src/exercises/ingest.js';
import { ingestRehabProtocols } from '../src/rehab/ingest.js';
import { executeTool, FORBIDDEN_TOOL_NAMES } from '../src/ai/tools.js';
import { runContentExpiryCheck } from '../src/jobs/content-expiry.js';
import { getObject } from '../src/media/s3.js';

describe('AI Rehab Assistant, Physio PDF Export & Content Expiry (REHAB-06, REHAB-12, REHAB-13, S-71)', () => {
  let client;
  let userA, userB;
  let cookieA, cookieB;
  let csrfA;
  let injuryA;
  let shoulderProtocol;
  let planA;
  let rehabExerciseRow;

  beforeAll(async () => {
    client = await pool.connect();
    await ingestExercises();
    await ingestRehabProtocols(client);

    const protos = await client.query(
      `SELECT * FROM rehab_protocols WHERE status = 'published' ORDER BY id ASC`
    );
    shoulderProtocol = protos.rows[0];

    // Find a rehab exercise in this protocol with easier/harder variants
    const exRes = await client.query(
      `SELECT re.*, e.name AS ex_name, ph.position AS phase_pos, ph.name AS phase_name, pr.title AS proto_title
       FROM rehab_exercises re
       JOIN exercises e ON re.exercise_id = e.id
       JOIN rehab_phases ph ON re.phase_id = ph.id
       JOIN rehab_protocols pr ON ph.protocol_id = pr.id
       WHERE pr.id = $1
       LIMIT 1`,
      [shoulderProtocol.id]
    );
    rehabExerciseRow = exRes.rows[0];

    const pwdHash = await hashPassword('AssistantReportPass123!');
    const runId = Date.now();

    // User A
    const resA = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`report_user_a_${runId}@test.local`, pwdHash, Buffer.from('dob_a')]
    );
    userA = resA.rows[0];
    await createUserKey(pool, userA.id);

    // User B
    const resB = await client.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, email`,
      [`report_user_b_${runId}@test.local`, pwdHash, Buffer.from('dob_b')]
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

    // Sessions
    const sessA = await createSession(db, userA.id, { ip: '127.0.0.1' });
    const sessB = await createSession(db, userB.id, { ip: '127.0.0.1' });

    cookieA = `session_id=${sessA.sessionToken}`;
    cookieB = `session_id=${sessB.sessionToken}`;
    csrfA = sessA.csrfToken;

    // Injuries
    const injResA = await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'shoulder_r', 'active', '2026-08-01', 4)
       RETURNING id`,
      [userA.id]
    );
    injuryA = injResA.rows[0];

    await client.query(
      `INSERT INTO injuries (user_id, area, status, onset_on, severity)
       VALUES ($1, 'knee_r', 'active', '2026-08-01', 3)`,
      [userB.id]
    );

    // Enroll User A in shoulder protocol
    const enrollRes = await request(app)
      .post('/api/v1/rehab/plans')
      .set('Cookie', cookieA)
      .set('x-csrf-token', csrfA)
      .send({
        injuryId: injuryA.id,
        protocolId: shoulderProtocol.id,
      });
    planA = enrollRes.body;
  });

  afterAll(async () => {
    if (client) {
      await client.query(`DELETE FROM users WHERE id IN ($1, $2)`, [userA?.id, userB?.id]);
      client.release();
    }
  });

  describe('AI Rehab Assistant: Protocol Variants Restriction (REHAB-06, S-26, S-71)', () => {
    it('executes getRehabExerciseVariants tool returning reviewed variants, protocol, and phase', async () => {
      const toolResult = await executeTool(
        'getRehabExerciseVariants',
        { exerciseId: rehabExerciseRow.exercise_id, protocolId: shoulderProtocol.id },
        { userId: userA.id },
        client
      );

      expect(toolResult.protocol.title).toBe(shoulderProtocol.title);
      expect(toolResult.phase.name).toBeDefined();
      expect(toolResult.currentExercise.name).toBe(rehabExerciseRow.ex_name);
      expect(toolResult.variants).toBeDefined();
      expect(toolResult.constraint).toContain('Restricted strictly to reviewed variants');
    });

    it('returns warning when exercise has no reviewed protocol variants', async () => {
      const toolResult = await executeTool(
        'getRehabExerciseVariants',
        { exerciseId: crypto.randomUUID() },
        { userId: userA.id },
        client
      );

      expect(toolResult.variants).toBeNull();
      expect(toolResult.message).toContain('Clinical authoring constraint: Do not invent unreviewed exercises');
    });

    it('strictly forbids AI from calling forbidden write tools (modifyProtocol, addInjury, editRule) (S-26, S-71)', async () => {
      for (const toolName of FORBIDDEN_TOOL_NAMES) {
        await expect(
          executeTool(toolName, {}, { userId: userA.id }, client)
        ).rejects.toThrow(/Security Violation/);
      }
    });
  });

  describe('Share with my Physio: PDF Report Export (REHAB-12, H8, S-01)', () => {
    let reportJob;

    it('generates clinical PDF report, uploads to S3, and returns expiring presigned link (202 Accepted)', async () => {
      // Log a sample rehab session and flare up first
      await client.query(
        `INSERT INTO rehab_logs (user_id, rehab_plan_id, phase_id, on_date, completed_items, pain_before, pain_after)
         VALUES ($1, $2, $3, '2026-10-25', '[]', 3, 2)`,
        [userA.id, planA.id, planA.currentPhase?.id]
      );

      await client.query(
        `INSERT INTO flare_ups (user_id, injury_id, rehab_plan_id, suspected_triggers)
         VALUES ($1, $2, $3, $4)`,
        [userA.id, injuryA.id, planA.id, ['load']]
      );

      const res = await request(app)
        .post('/api/v1/reports/physio')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({
          from: '2026-10-01',
          to: '2026-10-31',
          include: ['sessions', 'symptoms', 'rehab', 'injuries'],
          linkExpiresInDays: 1,
        });

      expect(res.status).toBe(202);
      expect(res.body.type).toBe('physio_report');
      expect(res.body.status).toBe('done');
      expect(res.body.downloadUrl).toBeDefined();
      expect(res.body.expiresAt).toBeDefined();
      expect(res.body.disclaimer).toContain('physiotherapist');
      reportJob = res.body;

      // Verify the generated PDF in S3 storage is valid PDF 1.4
      const jobDb = await client.query(`SELECT result_key FROM jobs WHERE id = $1`, [reportJob.id]);
      const pdfBytes = await getObject(jobDb.rows[0].result_key);

      expect(pdfBytes).toBeInstanceOf(Buffer);
      const pdfString = pdfBytes.toString('utf-8');
      expect(pdfString.startsWith('%PDF-1.4')).toBe(true);
      expect(pdfString.includes('%%EOF')).toBe(true);
      expect(pdfString).toContain('MANDATORY CLINICAL DISCLAIMER');
      expect(pdfString).toContain('FITNESS HUB - PHYSIOTHERAPY CLINICAL REPORT');

      // Verify zero progress photos, numerical recovery percentages, or unnecessary PII
      expect(pdfString).not.toMatch(/photo/i);
      expect(pdfString).not.toMatch(/\d+%\s*recover(ed|y)/i);
    });

    it('retrieves generated report details via GET /reports/physio/:id', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/physio/${reportJob.id}`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(reportJob.id);
      expect(res.body.kind).toBe('physio_report');
      expect(res.body.downloadUrl).toBeDefined();
    });

    it('enforces multi-tenant isolation on physio reports (User B gets 404)', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/physio/${reportJob.id}`)
        .set('Cookie', cookieB);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });
  });

  describe('Safety Acknowledgment Pathway (REHAB-07)', () => {
    it('acknowledges red flag safety event and resets needs_review plan to phase_1', async () => {
      // Trigger a safety event for User A
      const seRes = await client.query(
        `INSERT INTO safety_event (user_id, source, route)
         VALUES ($1, 'rehab', 'safety_pathway')
         RETURNING id`,
        [userA.id]
      );
      const eventId = seRes.rows[0].id;

      // Set plan state to needs_review
      await client.query(
        `UPDATE user_rehab_plans SET state = 'needs_review' WHERE id = $1`,
        [planA.id]
      );

      const res = await request(app)
        .post('/api/v1/safety/acknowledge')
        .set('Cookie', cookieA)
        .set('x-csrf-token', csrfA)
        .send({ safetyEventId: eventId });

      expect(res.status).toBe(204);

      // Verify safety_event has acknowledged_at populated
      const seDb = await client.query(`SELECT acknowledged_at FROM safety_event WHERE id = $1`, [eventId]);
      expect(seDb.rows[0].acknowledged_at).not.toBeNull();

      // Verify plan reset to phase_1
      const planDb = await client.query(`SELECT state FROM user_rehab_plans WHERE id = $1`, [planA.id]);
      expect(planDb.rows[0].state).toBe('phase_1');
    });
  });

  describe('24-Month Content Review Expiry Worker (REHAB-13, H9, S-12)', () => {
    it('automatically retires clinical protocols unreviewed for over 24 months', async () => {
      // Seed a protocol with reviewed_on 26 months ago
      const reviewer = await client.query(`SELECT id FROM reviewers LIMIT 1`);
      const oldProto = await client.query(
        `INSERT INTO rehab_protocols (slug, area, title, audience, reviewer_id, reviewed_on, status, source, exclusions, red_flags)
         VALUES ($1, 'ankle_foot_r', 'Outdated Ankle Protocol', 'athletes', $2, CURRENT_DATE - INTERVAL '26 months', 'published', 'Sports Med', '["fracture"]', '["numbness"]')
         RETURNING id, slug, status`,
        [`outdated-ankle-${Date.now()}`, reviewer.rows[0].id]
      );

      // Run expiry worker
      const result = await runContentExpiryCheck(client);

      expect(result.retiredProtocols.some(p => p.id === oldProto.rows[0].id)).toBe(true);

      // Verify protocol is now retired in DB
      const checkDb = await client.query(`SELECT status FROM rehab_protocols WHERE id = $1`, [oldProto.rows[0].id]);
      expect(checkDb.rows[0].status).toBe('retired');

      // Verify excluded from public catalog
      const catalogRes = await request(app)
        .get('/api/v1/rehab/programs')
        .set('Cookie', cookieA);

      expect(catalogRes.body.some(p => p.id === oldProto.rows[0].id)).toBe(false);
    });
  });
});
