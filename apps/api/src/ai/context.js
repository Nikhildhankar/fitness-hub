import { pool } from '../db/db.js';
import { sanitizePromptContext } from '@fitness-hub/rules';

/**
 * Coach Context Assembler & Permission Service (COACH-03, COACH-08, S-74)
 */

export const CONTEXT_TYPES = [
  'workouts',
  'measurements',
  'readiness',
  'health_profile',
  'injuries'
];

/**
 * Get current context source toggles and last sent timestamps for a user.
 * @param {string} userId
 * @param {object} [client]
 * @returns {Promise<Array<{ type: string, enabled: boolean, lastSentAt: string | null }>>}
 */
export async function getContextSources(userId, client = pool) {
  const dbConsentTypes = CONTEXT_TYPES.map((t) => `ai_context_${t}`);

  const res = await client.query(
    `SELECT DISTINCT ON (type) type, granted, at
     FROM consent_ledger
     WHERE user_id = $1 AND type = ANY($2::consent_type[])
     ORDER BY type, at DESC`,
    [userId, dbConsentTypes]
  );

  const consentMap = new Map();
  for (const row of res.rows) {
    const rawType = row.type.replace('ai_context_', '');
    consentMap.set(rawType, {
      enabled: row.granted === true,
      lastSentAt: row.at ? new Date(row.at).toISOString() : null
    });
  }

  // Get last sent message context sources
  const lastMsgRes = await client.query(
    `SELECT context_sources, created_at
     FROM coach_messages
     WHERE user_id = $1 AND role = 'user'
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId]
  );
  const lastMsg = lastMsgRes.rows[0];

  return CONTEXT_TYPES.map((t) => {
    const record = consentMap.get(t);
    const enabled = record ? record.enabled : true; // Enabled by default under master coach consent
    let lastSentAt = record?.lastSentAt || null;
    if (lastMsg && Array.isArray(lastMsg.context_sources) && lastMsg.context_sources.includes(t)) {
      lastSentAt = new Date(lastMsg.created_at).toISOString();
    }
    return {
      type: t,
      enabled,
      lastSentAt
    };
  });
}

/**
 * Update context sources in append-only consent_ledger.
 * @param {string} userId
 * @param {Array<{ type: string, enabled: boolean }>} sources
 * @param {object} [client]
 */
export async function updateContextSources(userId, sources, client = pool) {
  for (const s of sources) {
    if (!CONTEXT_TYPES.includes(s.type)) {
      continue;
    }
    const consentType = `ai_context_${s.type}`;
    await client.query(
      `INSERT INTO consent_ledger (user_id, type, version, granted)
       VALUES ($1, $2::consent_type, '1.0', $3)`,
      [userId, consentType, !!s.enabled]
    );
  }

  return getContextSources(userId, client);
}

/**
 * Assemble sanitized context for the AI prompt based strictly on user's granted consent toggles.
 * @param {string} userId
 * @param {object} [client]
 * @returns {Promise<{ preview: object, sources: Array<object>, consentFlags: object }>}
 */
export async function assembleUserPromptContext(userId, client = pool) {
  const sources = await getContextSources(userId, client);
  const consentFlags = {};
  for (const s of sources) {
    consentFlags[s.type] = s.enabled;
  }

  const rawContext = {};

  // 1. Health profile (from users table)
  if (consentFlags.health_profile) {
    const userRes = await client.query(
      `SELECT goal, experience, equipment, max_sessions_per_week
       FROM users
       WHERE id = $1`,
      [userId]
    );
    if (userRes.rows.length > 0) {
      const u = userRes.rows[0];
      rawContext.health_profile = {
        primaryGoal: u.goal,
        experienceLevel: u.experience,
        availableEquipment: u.equipment,
        maxSessionsPerWeek: u.max_sessions_per_week
      };
    }
  }

  // 2. Active injuries
  if (consentFlags.injuries) {
    const injRes = await client.query(
      `SELECT area, side, severity, clinician_confirmed
       FROM injuries
       WHERE user_id = $1
       ORDER BY severity DESC`,
      [userId]
    );
    rawContext.injuries = injRes.rows.map((r) => ({
      area: r.area,
      side: r.side,
      severity: r.severity,
      clinicianConfirmed: r.clinician_confirmed
    }));

    const rehabRes = await client.query(
      `SELECT p.id, p.injury_id, p.source, p.state,
              ph.position AS phase_position, ph.name AS phase_name,
              pr.title AS protocol_title
       FROM user_rehab_plans p
       LEFT JOIN rehab_phases ph ON p.current_phase_id = ph.id
       LEFT JOIN rehab_protocols pr ON p.protocol_id = pr.id
       WHERE p.user_id = $1 AND p.state NOT IN ('completed')
       ORDER BY p.started_on DESC`,
      [userId]
    );

    if (rehabRes.rows.length > 0) {
      rawContext.active_rehab_plans = rehabRes.rows.map((r) => ({
        planId: r.id,
        injuryId: r.injury_id,
        source: r.source,
        state: r.state,
        phasePosition: r.phase_position,
        phaseName: r.phase_name,
        protocolTitle: r.protocol_title,
      }));
    }
  }

  // 3. Workouts (past 4 weeks)
  if (consentFlags.workouts) {
    const wsRes = await client.query(
      `SELECT id, local_date, perceived_effort
       FROM workout_sessions
       WHERE user_id = $1 AND local_date >= (CURRENT_DATE - INTERVAL '28 days')
       ORDER BY local_date DESC
       LIMIT 10`,
      [userId]
    );
    const sessionIds = wsRes.rows.map((r) => r.id);
    let setsBySession = new Map();

    if (sessionIds.length > 0) {
      const setsRes = await client.query(
        `SELECT es.session_id, es.sets, es.reps, es.load_kg, es.rpe, e.name AS exercise_name
         FROM exercise_sets es
         JOIN exercises e ON es.exercise_id = e.id
         WHERE es.session_id = ANY($1::uuid[])`,
        [sessionIds]
      );
      for (const row of setsRes.rows) {
        if (!setsBySession.has(row.session_id)) {
          setsBySession.set(row.session_id, []);
        }
        setsBySession.get(row.session_id).push({
          name: row.exercise_name,
          sets: row.sets,
          reps: row.reps,
          loadKg: row.load_kg ? Number(row.load_kg) : 0,
          rpe: row.rpe
        });
      }
    }

    rawContext.workouts = wsRes.rows.map((s) => ({
      date: s.local_date,
      perceivedEffort: s.perceived_effort,
      exercises: setsBySession.get(s.id) || []
    }));
  }

  // 4. Measurements (from check_ins table)
  if (consentFlags.measurements) {
    try {
      const checkInRes = await client.query(
        `SELECT week_start, weight_kg_enc, measurements_enc
         FROM check_ins
         WHERE user_id = $1
         ORDER BY week_start DESC
         LIMIT 1`,
        [userId]
      );
      if (checkInRes.rows.length > 0) {
        const c = checkInRes.rows[0];
        let weight = null;
        let measurements = {};
        try {
          const { getUserKey } = await import('../crypto/envelope.js');
          const { decryptEnvelope } = await import('../crypto/envelope.js');
          const dek = await getUserKey(client, userId);
          if (c.weight_kg_enc && dek) {
            const rawW = decryptEnvelope(c.weight_kg_enc, dek);
            weight = parseFloat(rawW);
          }
          if (c.measurements_enc && dek) {
            const rawM = decryptEnvelope(c.measurements_enc, dek);
            measurements = JSON.parse(rawM);
          }
        } catch {
          // If decryption fails or key not yet generated, continue with nulls
        }

        rawContext.measurements = {
          weightAvg7dKg: weight,
          waistCm: measurements.waist || null,
          chestCm: measurements.chest || null,
          hipsCm: measurements.hip || null
        };
      }
    } catch {
      // Continue without measurements
    }
  }

  // 5. Readiness (from readiness_entries table)
  if (consentFlags.readiness) {
    try {
      const readinessRes = await client.query(
        `SELECT on_date, sleep, soreness, energy
         FROM readiness_entries
         WHERE user_id = $1
         ORDER BY on_date DESC
         LIMIT 1`,
        [userId]
      );
      if (readinessRes.rows.length > 0) {
        const r = readinessRes.rows[0];
        rawContext.readiness = {
          score: Math.round(((r.sleep + (6 - r.soreness) + r.energy) / 15) * 10),
          sleepRating: r.sleep,
          sorenessRating: r.soreness,
          energyRating: r.energy
        };
      }
    } catch {
      // Continue without readiness
    }
  }

  // Sanitize and minimize data (S-74)
  const preview = sanitizePromptContext(rawContext, consentFlags);

  return {
    preview,
    sources,
    consentFlags
  };
}
