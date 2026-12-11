import crypto from 'node:crypto';
import { sql } from 'kysely';
import { config } from '../config/env.js';
import { db } from '../db/db.js';
import { generateDataKey, wrapDataKey, unwrapDataKey } from './envelope.js';

export class KeyNotFoundError extends Error {
  constructor(userId) {
    super(`No data encryption key found for user ${userId}`);
    this.name = 'KeyNotFoundError';
    this.code = 'KEY_NOT_FOUND';
  }
}

function resolveExecutor(executor) {
  if (executor && typeof executor.getExecutor === 'function') {
    return executor;
  }
  return db;
}

/**
 * Creates and stores a new wrapped Data Encryption Key (DEK) for a user.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} userId - UUID of the user
 * @param {string} [masterKey] - Optional master key override
 * @returns {Promise<{ keyId: string, dek: Buffer }>}
 */
export async function createUserKey(executor, userId, options = {}) {
  const exec = resolveExecutor(executor);
  const opts = typeof options === 'string' ? { masterKey: options } : options;
  const masterKey = opts.masterKey || config.ENCRYPTION_MASTER_KEY;
  const dek = opts.dek || generateDataKey();
  const keyId = opts.keyId || crypto.randomUUID();
  const wrappedKey = wrapDataKey(dek, masterKey);

  await sql`
    INSERT INTO user_data_keys (user_id, key_id, wrapped_key)
    VALUES (${userId}, ${keyId}, ${wrappedKey})
  `.execute(exec);

  return { keyId, dek };
}

/**
 * Retrieves and unwraps the Data Encryption Key (DEK) for a user.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} userId - UUID of the user
 * @param {string} [masterKey] - Optional master key override
 * @returns {Promise<{ keyId: string, dek: Buffer }>}
 */
export async function getUserKey(executor, userId, masterKey = config.ENCRYPTION_MASTER_KEY) {
  const exec = resolveExecutor(executor);
  const result = await sql`
    SELECT key_id, wrapped_key
    FROM user_data_keys
    WHERE user_id = ${userId}
  `.execute(exec);

  if (result.rows.length === 0) {
    throw new KeyNotFoundError(userId);
  }

  const row = result.rows[0];
  const dek = unwrapDataKey(row.wrapped_key, masterKey);

  return { keyId: row.key_id, dek };
}

/**
 * Permanently crypto-shreds a user's data by deleting their DEK.
 * Once executed, all existing encrypted fields (dob_enc, notes_enc, etc.)
 * become permanently unrecoverable ciphertext.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} userId - UUID of the user
 * @returns {Promise<boolean>}
 */
export async function cryptoShredUser(executor, userId) {
  const exec = resolveExecutor(executor);
  const res = await sql`
    DELETE FROM user_data_keys
    WHERE user_id = ${userId}
    RETURNING user_id
  `.execute(exec);

  return res.rows.length > 0;
}

/**
 * Re-wraps all user data keys with a new master key without modifying any table rows.
 *
 * @param {import('kysely').Kysely<any>|import('kysely').Transaction<any>} executor
 * @param {string} oldMasterKey - Previous master key
 * @param {string} newMasterKey - New master key
 * @returns {Promise<number>} Number of keys re-wrapped
 */
export async function rotateMasterKey(executor, oldMasterKey, newMasterKey, userId = null) {
  const exec = resolveExecutor(executor);
  const rows = userId
    ? await sql`SELECT user_id, key_id, wrapped_key FROM user_data_keys WHERE user_id = ${userId}`.execute(
        exec
      )
    : await sql`SELECT user_id, key_id, wrapped_key FROM user_data_keys`.execute(exec);

  let updatedCount = 0;

  for (const row of rows.rows) {
    try {
      const dek = unwrapDataKey(row.wrapped_key, oldMasterKey);
      const rewrapped = wrapDataKey(dek, newMasterKey);

      await sql`
        UPDATE user_data_keys
        SET wrapped_key = ${rewrapped}, rotated_at = now()
        WHERE user_id = ${row.user_id}
      `.execute(executor);

      updatedCount++;
    } catch {
      // Skip keys not encrypted with oldMasterKey
    }
  }

  return updatedCount;
}
