import crypto from 'node:crypto';
import { sql } from 'kysely';

export class TokenInvalidError extends Error {
  constructor(message = 'Invalid or expired token') {
    super(message);
    this.name = 'TokenInvalidError';
    this.code = 'TOKEN_INVALID';
  }
}

/**
 * Creates a single-use authentication token (for email verification or password reset).
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} userId - UUID of the user
 * @param {'verify_email'|'reset_password'|'change_email'} purpose
 * @param {number} [ttlMinutes=30] - Expiration time in minutes
 * @returns {Promise<string>} Plaintext token to be emailed to user
 */
export async function createAuthToken(executor, userId, purpose, ttlMinutes = 30) {
  // 256-bit CSPRNG token (SECURITY S-14)
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await sql`
    INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
    VALUES (${userId}, ${purpose}, ${tokenHash}, ${expiresAt})
  `.execute(executor);

  return rawToken;
}

/**
 * Consumes a single-use authentication token.
 * Throws TokenInvalidError if token is not found, expired, or already used.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} rawToken - Plaintext token provided by user
 * @param {'verify_email'|'reset_password'|'change_email'} purpose
 * @returns {Promise<string>} The user ID associated with the token
 */
export async function consumeAuthToken(executor, rawToken, purpose) {
  if (typeof rawToken !== 'string' || rawToken.length < 32) {
    throw new TokenInvalidError('Malformed token');
  }

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest();

  // Atomically select and mark used
  const result = await sql`
    UPDATE auth_tokens
    SET used_at = now()
    WHERE token_hash = ${tokenHash}
      AND purpose = ${purpose}
      AND used_at IS NULL
      AND expires_at > now()
    RETURNING user_id
  `.execute(executor);

  if (result.rows.length === 0) {
    throw new TokenInvalidError('Token is invalid, expired, or has already been used');
  }

  return result.rows[0].user_id;
}
