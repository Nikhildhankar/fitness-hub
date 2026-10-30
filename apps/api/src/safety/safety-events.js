import { pool } from '../db/db.js';

/**
 * Clinical Safety Event Logging & Acknowledgment (REHAB, SAFE-001..012)
 *
 * Appends safety triggers (red-flags, emergency stop, symptom flares)
 * to the append-only `safety_event` table.
 * Adheres to privacy constraint: NEVER store user free-text messages.
 */

/**
 * Record a clinical safety event.
 * @param {object} params
 * @param {string} params.userId
 * @param {'rehab' | 'session' | 'check_in' | 'triage'} [params.source='rehab']
 * @param {'safety_pathway' | 'refused' | 'fallback'} [params.route='safety_pathway']
 * @param {string|null} [params.ruleId=null]
 * @param {object} [client]
 * @returns {Promise<{ id: string, at: string, route: string, source: string, acknowledged: boolean }>}
 */
export async function recordSafetyEvent(
  { userId, source = 'rehab', route = 'safety_pathway', ruleId = null },
  client = pool
) {
  const res = await client.query(
    `INSERT INTO safety_event (user_id, source, route, rule_id, at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id, at, route, source, acknowledged_at`,
    [userId, source, route, ruleId]
  );

  const row = res.rows[0];
  return {
    id: row.id,
    at: row.at,
    route: row.route,
    source: row.source,
    acknowledged: !!row.acknowledged_at
  };
}

/**
 * Acknowledge a safety event.
 * @param {string} userId
 * @param {string} eventId
 * @param {object} [client]
 */
export async function acknowledgeSafetyEvent(userId, eventId, client = pool) {
  const res = await client.query(
    `UPDATE safety_event
     SET acknowledged_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, acknowledged_at`,
    [eventId, userId]
  );

  return res.rows[0] || null;
}

/**
 * Get active unacknowledged safety events for a user.
 * @param {string} userId
 * @param {object} [client]
 */
export async function getUnacknowledgedSafetyEvents(userId, client = pool) {
  const res = await client.query(
    `SELECT id, at, source, route, rule_id
     FROM safety_event
     WHERE user_id = $1 AND acknowledged_at IS NULL
     ORDER BY at DESC`,
    [userId]
  );

  return res.rows;
}
