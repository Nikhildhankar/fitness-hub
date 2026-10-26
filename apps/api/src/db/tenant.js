import { db, sql } from './db.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(id) {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

/**
 * Executes a callback within an isolated PostgreSQL transaction where `app.user_id`
 * is set to the authenticated user ID for Row-Level Security (RLS).
 *
 * `is_local = true` ensures the configuration setting is strictly bound to the
 * transaction lifetime and automatically cleared on commit or rollback.
 *
 * @param {string} userId - UUID of the authenticated user
 * @param {Function} callback - Async function receiving the transaction object
 * @returns {Promise<any>}
 */
export async function withUserContext(userId, callback) {
  if (!isValidUuid(userId)) {
    throw new Error(`Invalid userId for tenant context: "${userId}" is not a valid UUID`);
  }

  return db.transaction().execute(async (trx) => {
    // Switch to application role (non-superuser) so RLS policies are strictly enforced (SECURITY S-21)
    await sql`SET LOCAL ROLE app`.execute(trx);
    // set_config(setting_name, new_value, is_local)
    // is_local = true is equivalent to SET LOCAL
    await sql`SELECT set_config('app.user_id', ${userId}, true)`.execute(trx);
    return await callback(trx);
  });
}

/**
 * Executes a callback within a transaction without user context (e.g. public or auth queries).
 *
 * @param {Function} callback - Async function receiving the transaction object
 * @returns {Promise<any>}
 */
export async function withoutUserContext(callback) {
  return db.transaction().execute(async (trx) => {
    await sql`SET LOCAL ROLE app`.execute(trx);
    await sql`SELECT set_config('app.user_id', '', true)`.execute(trx);
    return await callback(trx);
  });
}
