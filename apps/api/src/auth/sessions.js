import crypto from 'node:crypto';
import { sql } from 'kysely';

const SESSION_ABSOLUTE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Creates a new server-side session in auth_sessions table.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} userId - UUID of the authenticated user
 * @param {import('express').Request} [req] - Optional Express request for metadata
 * @returns {Promise<{ sessionId: string, sessionToken: string, csrfToken: string }>}
 */
export async function createSession(executor, userId, req = {}) {
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');

  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest();
  const csrfHash = crypto.createHash('sha256').update(csrfToken).digest();
  const expiresAt = new Date(Date.now() + SESSION_ABSOLUTE_TTL_MS);

  const userAgent = req.headers ? req.headers['user-agent'] : null;
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || '127.0.0.1';
  const ipHash = crypto.createHash('sha256').update(ip).digest();

  const result = await sql`
    INSERT INTO auth_sessions (user_id, token_hash, csrf_hash, user_agent, ip_hash, expires_at, reauth_at)
    VALUES (${userId}, ${tokenHash}, ${csrfHash}, ${userAgent}, ${ipHash}, ${expiresAt}, now())
    RETURNING id
  `.execute(executor);

  return {
    sessionId: result.rows[0].id,
    sessionToken,
    csrfToken
  };
}

/**
 * Validates a session token, checks idle and absolute timeouts, and touches last_seen_at.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} sessionToken - Plaintext cookie session token
 * @returns {Promise<object|null>} Session and user object, or null if invalid/expired
 */
export async function findSession(executor, sessionToken) {
  if (!sessionToken || typeof sessionToken !== 'string') {
    return null;
  }

  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest();

  const result = await sql`
    SELECT 
      s.id AS session_id,
      s.user_id,
      s.csrf_hash,
      s.created_at AS session_created_at,
      s.last_seen_at,
      s.expires_at,
      s.reauth_at,
      u.email,
      u.display_name,
      u.role,
      u.totp_enabled,
      u.mindset_mode,
      u.timezone,
      u.locale,
      u.week_starts_on,
      u.equipment,
      u.deleted_at
    FROM auth_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND u.deleted_at IS NULL
  `.execute(executor);

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];

  // Enforce 30-minute idle timeout (SECURITY S-12)
  const lastSeenMs = new Date(row.last_seen_at).getTime();
  if (Date.now() - lastSeenMs > SESSION_IDLE_TIMEOUT_MS) {
    await sql`
      UPDATE auth_sessions
      SET revoked_at = now()
      WHERE id = ${row.session_id}
    `.execute(executor);
    return null;
  }

  // Touch last_seen_at
  await sql`
    UPDATE auth_sessions
    SET last_seen_at = now()
    WHERE id = ${row.session_id}
  `.execute(executor);

  return {
    id: row.session_id,
    userId: row.user_id,
    csrfHash: row.csrf_hash,
    reauthAt: row.reauth_at,
    user: {
      id: row.user_id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      totpEnabled: row.totp_enabled,
      mindsetMode: Boolean(row.mindset_mode),
      timezone: row.timezone || 'Asia/Kolkata',
      locale: row.locale || 'en',
      weekStartsOn: row.week_starts_on ?? 1,
      equipment: row.equipment || []
    }
  };
}

/**
 * Revokes a single session.
 */
export async function revokeSession(executor, sessionId, userId) {
  const result = await sql`
    UPDATE auth_sessions
    SET revoked_at = now()
    WHERE id = ${sessionId} AND user_id = ${userId}
    RETURNING id
  `.execute(executor);

  return result.rows.length > 0;
}

/**
 * Revokes all sessions for a user, optionally exempting one.
 */
export async function revokeAllUserSessions(executor, userId, exceptSessionId = null) {
  if (exceptSessionId) {
    await sql`
      UPDATE auth_sessions
      SET revoked_at = now()
      WHERE user_id = ${userId} AND id <> ${exceptSessionId} AND revoked_at IS NULL
    `.execute(executor);
  } else {
    await sql`
      UPDATE auth_sessions
      SET revoked_at = now()
      WHERE user_id = ${userId} AND revoked_at IS NULL
    `.execute(executor);
  }
}
