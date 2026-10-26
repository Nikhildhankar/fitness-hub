import argon2 from 'argon2';

const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 128;

// OWASP ASVS / SECURITY S-10 parameters
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1
};

export class PasswordValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PasswordValidationError';
    this.code = 'PASSWORD_VALIDATION_ERROR';
  }
}

/**
 * Validates password length (10..128 chars).
 * @param {string} password
 */
export function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    throw new PasswordValidationError('Password must be a string');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new PasswordValidationError(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new PasswordValidationError(
      `Password must be at most ${MAX_PASSWORD_LENGTH} characters long`
    );
  }
}

/**
 * Hashes password using Argon2id with 19 MiB memory and 2 iterations.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  validatePasswordStrength(password);
  return argon2.hash(password, ARGON2_OPTIONS);
}

/**
 * Verifies a password against an Argon2id hash.
 * @param {string} hash
 * @param {string} password
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(hash, password) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/**
 * Performs a dummy Argon2id hash to equalize timing on non-existent account lookups.
 * @returns {Promise<void>}
 */
export async function dummyHash() {
  await argon2.hash('dummy-password-for-timing-equalization', ARGON2_OPTIONS).catch(() => {});
}
