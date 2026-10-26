import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 1;
const KEY_LEN = 32; // 256 bits
const IV_LEN = 12; // 96 bits for GCM
const AUTH_TAG_LEN = 16; // 128 bits
const KEY_ID_LEN = 16; // 128-bit raw UUID
const HEADER_LEN = 1 + KEY_ID_LEN + IV_LEN + AUTH_TAG_LEN; // 45 bytes

/**
 * Normalizes a key input (Buffer, 64-character hex string, or UTF-8 string) to 32 bytes Buffer.
 */
export function normalizeKey(key) {
  if (Buffer.isBuffer(key) && key.length === KEY_LEN) {
    return key;
  }
  if (typeof key === 'string') {
    if (key.length === 64 && /^[0-9a-fA-F]+$/.test(key)) {
      return Buffer.from(key, 'hex');
    }
    // If arbitrary string, derive 32-byte key via SHA-256
    return crypto.createHash('sha256').update(key).digest();
  }
  throw new Error('Invalid key: must be a 32-byte Buffer or a 64-char hex string');
}

/**
 * Converts a UUID string into a 16-byte Buffer.
 */
export function uuidToBytes(uuidStr) {
  const hex = uuidStr.replace(/-/g, '');
  if (hex.length !== 32) {
    throw new Error(`Invalid UUID string: ${uuidStr}`);
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Converts a 16-byte Buffer into a standard formatted UUID string.
 */
export function bytesToUuid(buf) {
  if (!Buffer.isBuffer(buf) || buf.length !== 16) {
    throw new Error('Invalid UUID buffer: must be 16 bytes');
  }
  const hex = buf.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32)
  ].join('-');
}

/**
 * Generates a random 256-bit (32-byte) Data Encryption Key (DEK).
 * @returns {Buffer}
 */
export function generateDataKey() {
  return crypto.randomBytes(KEY_LEN);
}

/**
 * Wraps a Data Encryption Key (DEK) with the Master Key (KEK) using AES-256-GCM.
 * Output structure: [IV (12)][AuthTag (16)][Ciphertext (32)] (60 bytes)
 * @param {Buffer} dek - 32-byte DEK
 * @param {Buffer|string} masterKey - 32-byte Master Key
 * @returns {Buffer}
 */
export function wrapDataKey(dek, masterKey) {
  const kek = normalizeKey(masterKey);
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGORITHM, kek, iv);

  const ciphertext = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, ciphertext]);
}

/**
 * Unwraps a wrapped Data Encryption Key (DEK) using the Master Key (KEK).
 * @param {Buffer} wrappedKey - 60-byte wrapped key Buffer
 * @param {Buffer|string} masterKey - 32-byte Master Key
 * @returns {Buffer}
 */
export function unwrapDataKey(wrappedKey, masterKey) {
  if (!Buffer.isBuffer(wrappedKey) || wrappedKey.length !== IV_LEN + AUTH_TAG_LEN + KEY_LEN) {
    throw new Error('Invalid wrapped key: corrupted or incorrect length');
  }

  const kek = normalizeKey(masterKey);
  const iv = wrappedKey.subarray(0, IV_LEN);
  const authTag = wrappedKey.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN);
  const ciphertext = wrappedKey.subarray(IV_LEN + AUTH_TAG_LEN);

  const decipher = crypto.createDecipheriv(ALGORITHM, kek, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Encrypts plaintext into a binary envelope buffer.
 * Envelope layout:
 * [Version (1)][Key ID (16)][IV (12)][AuthTag (16)][Ciphertext (N)]
 *
 * @param {string|Buffer|object} plaintext - Data to encrypt
 * @param {Buffer} dek - 32-byte Data Encryption Key
 * @param {string} keyId - UUID string identifying the user's data key
 * @returns {Buffer}
 */
export function encryptEnvelope(plaintext, dek, keyId) {
  const normDek = normalizeKey(dek);
  let dataBuffer;

  if (Buffer.isBuffer(plaintext)) {
    dataBuffer = plaintext;
  } else if (typeof plaintext === 'object') {
    dataBuffer = Buffer.from(JSON.stringify(plaintext), 'utf-8');
  } else {
    dataBuffer = Buffer.from(String(plaintext), 'utf-8');
  }

  const keyIdBytes = uuidToBytes(keyId);
  const iv = crypto.randomBytes(IV_LEN);

  const cipher = crypto.createCipheriv(ALGORITHM, normDek, iv);
  const ciphertext = Buffer.concat([cipher.update(dataBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const versionBuf = Buffer.from([VERSION]);

  return Buffer.concat([versionBuf, keyIdBytes, iv, authTag, ciphertext]);
}

/**
 * Decrypts a binary envelope buffer using the DEK.
 * Throws on tampering, corrupted auth tag, or incorrect key.
 *
 * @param {Buffer} envelope - The binary envelope
 * @param {Buffer} dek - 32-byte Data Encryption Key
 * @param {object} [options]
 * @param {boolean} [options.asBuffer=false] - Return Buffer instead of UTF-8 string
 * @returns {string|Buffer}
 */
export function decryptEnvelope(envelope, dek, options = { asBuffer: false }) {
  if (!Buffer.isBuffer(envelope) || envelope.length < HEADER_LEN) {
    throw new Error('Invalid envelope: payload too short or not a Buffer');
  }

  const version = envelope.readUInt8(0);
  if (version !== VERSION) {
    throw new Error(`Unsupported envelope version: ${version}`);
  }

  const normDek = normalizeKey(dek);
  const _keyIdBytes = envelope.subarray(1, 1 + KEY_ID_LEN);
  const iv = envelope.subarray(1 + KEY_ID_LEN, 1 + KEY_ID_LEN + IV_LEN);
  const authTag = envelope.subarray(
    1 + KEY_ID_LEN + IV_LEN,
    1 + KEY_ID_LEN + IV_LEN + AUTH_TAG_LEN
  );
  const ciphertext = envelope.subarray(HEADER_LEN);

  const decipher = crypto.createDecipheriv(ALGORITHM, normDek, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  if (options.asBuffer) {
    return decrypted;
  }

  return decrypted.toString('utf-8');
}

/**
 * Inspects envelope metadata without decrypting ciphertext.
 * @param {Buffer} envelope
 * @returns {{ version: number, keyId: string }}
 */
export function inspectEnvelope(envelope) {
  if (!Buffer.isBuffer(envelope) || envelope.length < HEADER_LEN) {
    throw new Error('Invalid envelope: payload too short or not a Buffer');
  }
  const version = envelope.readUInt8(0);
  const keyId = bytesToUuid(envelope.subarray(1, 1 + KEY_ID_LEN));
  return { version, keyId };
}
