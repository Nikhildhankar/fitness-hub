import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { pool } from '../src/db/db.js';
import {
  recordSafetyEvent,
  acknowledgeSafetyEvent,
  getUnacknowledgedSafetyEvents
} from '../src/safety/safety-events.js';

describe('Safety Event Logging & Acknowledgment API (COACH-02, S-73)', () => {
  let testUserId;

  beforeAll(async () => {
    const userRes = await pool.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('safety-test-user@fitnesshub.local', 'hash', 'user', '\\x01020304')
       RETURNING id`
    );
    testUserId = userRes.rows[0].id;
  });

  afterAll(async () => {
    if (testUserId) {
      await pool.query(`DELETE FROM users WHERE id = $1`, [testUserId]);
    }
  });

  it('records safety event without storing free-text user messages (S-73)', async () => {
    const event = await recordSafetyEvent({
      userId: testUserId,
      source: 'triage',
      route: 'safety_pathway'
    });

    expect(event.id).toBeDefined();
    expect(event.route).toBe('safety_pathway');
    expect(event.source).toBe('triage');
    expect(event.acknowledged).toBe(false);

    // Verify row directly in PostgreSQL schema: no text columns exist on safety_event
    const dbRes = await pool.query(`SELECT * FROM safety_event WHERE id = $1`, [event.id]);
    expect(dbRes.rows.length).toBe(1);
    const row = dbRes.rows[0];
    expect(row.user_id).toBe(testUserId);
    expect(row.acknowledged_at).toBeNull();
    // Prove absence of user text leakage
    expect(row.text).toBeUndefined();
    expect(row.message).toBeUndefined();
  });

  it('lists unacknowledged safety events and supports acknowledgment', async () => {
    const event = await recordSafetyEvent({
      userId: testUserId,
      source: 'triage',
      route: 'safety_pathway'
    });

    const unackBefore = await getUnacknowledgedSafetyEvents(testUserId);
    expect(unackBefore.some((e) => e.id === event.id)).toBe(true);

    const acknowledged = await acknowledgeSafetyEvent(testUserId, event.id);
    expect(acknowledged.acknowledged_at).toBeDefined();

    const unackAfter = await getUnacknowledgedSafetyEvents(testUserId);
    expect(unackAfter.some((e) => e.id === event.id)).toBe(false);
  });
});
