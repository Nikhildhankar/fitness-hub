import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import {
  generateDataKey,
  wrapDataKey,
  unwrapDataKey,
  encryptEnvelope,
  decryptEnvelope,
  inspectEnvelope
} from '../src/crypto/envelope.js';
import {
  createUserKey,
  getUserKey,
  cryptoShredUser,
  rotateMasterKey,
  KeyNotFoundError
} from '../src/crypto/user-keys.js';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

describe('Envelope Encryption & Crypto-Shredding (SECURITY S-51, HLTH-01)', () => {
  const masterKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  let testUserId;

  beforeAll(async () => {
    await migrate();

    testUserId = crypto.randomUUID();
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc)
      VALUES (${testUserId}, ${`crypto_test_${Date.now()}@test.local`}, 'dummy_hash', ${Buffer.from('dummy_dob')})
    `.execute(db);
  });

  afterAll(async () => {
    if (testUserId) {
      await sql`DELETE FROM users WHERE id = ${testUserId}`.execute(db);
    }
    await pool.end();
  });

  describe('Low-Level Envelope Primitives', () => {
    it('generates a 32-byte random data encryption key (DEK)', () => {
      const dek = generateDataKey();
      expect(Buffer.isBuffer(dek)).toBe(true);
      expect(dek.length).toBe(32);
    });

    it('wraps and unwraps DEK using AES-256-GCM master key', () => {
      const dek = generateDataKey();
      const wrapped = wrapDataKey(dek, masterKey);

      expect(Buffer.isBuffer(wrapped)).toBe(true);
      expect(wrapped.length).toBe(12 + 16 + 32); // 60 bytes

      const unwrapped = unwrapDataKey(wrapped, masterKey);
      expect(unwrapped.equals(dek)).toBe(true);
    });

    it('encrypts and decrypts strings, dates, and JSON objects round-trip', () => {
      const dek = generateDataKey();
      const keyId = crypto.randomUUID();

      // String encryption
      const secretNote = 'Patient reported sharp medial meniscus pain during squats';
      const noteEnvelope = encryptEnvelope(secretNote, dek, keyId);
      expect(noteEnvelope.length).toBeGreaterThan(45);

      const decryptedNote = decryptEnvelope(noteEnvelope, dek);
      expect(decryptedNote).toBe(secretNote);

      // JSON Object encryption
      const healthData = { symptoms: ['stabbing', 'clicking'], severity: 6, onset: '2026-05-01' };
      const objectEnvelope = encryptEnvelope(healthData, dek, keyId);
      const decryptedObject = JSON.parse(decryptEnvelope(objectEnvelope, dek));
      expect(decryptedObject).toEqual(healthData);

      // Metadata inspection
      const meta = inspectEnvelope(noteEnvelope);
      expect(meta.version).toBe(1);
      expect(meta.keyId).toBe(keyId);
    });

    it('detects tampering and throws an authentication error on corrupted ciphertext', () => {
      const dek = generateDataKey();
      const keyId = crypto.randomUUID();
      const envelope = encryptEnvelope('Sensitive medical notes', dek, keyId);

      // Flip the last byte of the ciphertext
      const tampered = Buffer.from(envelope);
      tampered[tampered.length - 1] ^= 0x01;

      expect(() => decryptEnvelope(tampered, dek)).toThrow();
    });

    it('detects tampering and throws an authentication error on corrupted auth tag', () => {
      const dek = generateDataKey();
      const keyId = crypto.randomUUID();
      const envelope = encryptEnvelope('Sensitive medical notes', dek, keyId);

      // Flip a byte in the GCM auth tag (bytes 29..44)
      const tampered = Buffer.from(envelope);
      tampered[32] ^= 0xff;

      expect(() => decryptEnvelope(tampered, dek)).toThrow();
    });

    it('rejects malformed or truncated envelope buffers', () => {
      const dek = generateDataKey();
      const shortBuffer = Buffer.from([1, 2, 3, 4]);

      expect(() => decryptEnvelope(shortBuffer, dek)).toThrow(/Invalid envelope/);
      expect(() => inspectEnvelope(shortBuffer)).toThrow(/Invalid envelope/);
    });
  });

  describe('Database User Key Lifecycle & Crypto-Shredding', () => {
    it('creates, persists, and retrieves wrapped user data key', async () => {
      const { keyId, dek } = await createUserKey(db, testUserId, masterKey);

      expect(keyId).toBeDefined();
      expect(dek.length).toBe(32);

      const retrieved = await getUserKey(db, testUserId, masterKey);
      expect(retrieved.keyId).toBe(keyId);
      expect(retrieved.dek.equals(dek)).toBe(true);
    });

    it('supports master key rotation without data re-encryption', async () => {
      const newMasterKey = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

      // 1. Encrypt test message with user's current DEK
      const current = await getUserKey(db, testUserId, masterKey);
      const testSecret = 'Rehab protocol: 3x10 isometric quad sets';
      const envelope = encryptEnvelope(testSecret, current.dek, current.keyId);

      // 2. Rotate master key across the database
      const rewrappedCount = await rotateMasterKey(db, masterKey, newMasterKey);
      expect(rewrappedCount).toBeGreaterThanOrEqual(1);

      // 3. Retrieve user key using new master key
      const afterRotation = await getUserKey(db, testUserId, newMasterKey);
      expect(afterRotation.keyId).toBe(current.keyId);
      expect(afterRotation.dek.equals(current.dek)).toBe(true);

      // 4. Verify existing envelope still decrypts perfectly with unchanged DEK
      const decrypted = decryptEnvelope(envelope, afterRotation.dek);
      expect(decrypted).toBe(testSecret);

      // 5. Verify old master key fails to unwrap the rotated key
      await expect(getUserKey(db, testUserId, masterKey)).rejects.toThrow();

      // Restore original master key for clean test state
      await rotateMasterKey(db, newMasterKey, masterKey);
    });

    it('crypto-shreds user data by destroying the wrapped DEK', async () => {
      const user = await getUserKey(db, testUserId, masterKey);
      const privateData = 'Secret psychiatric consult note';
      const encryptedData = encryptEnvelope(privateData, user.dek, user.keyId);

      // Decrypt succeeds before shredding
      expect(decryptEnvelope(encryptedData, user.dek)).toBe(privateData);

      // Execute crypto-shredding (delete user_data_keys row)
      const shredded = await cryptoShredUser(db, testUserId);
      expect(shredded).toBe(true);

      // Key lookup now fails
      await expect(getUserKey(db, testUserId, masterKey)).rejects.toThrow(KeyNotFoundError);

      // Without DEK, ciphertext is permanently unrecoverable
      const bogusDek = generateDataKey();
      expect(() => decryptEnvelope(encryptedData, bogusDek)).toThrow();
    });
  });
});
