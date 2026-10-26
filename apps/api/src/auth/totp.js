import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Encodes a buffer to RFC 4648 Base32 string.
 * @param {Buffer} buffer
 * @returns {string}
 */
export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Decodes an RFC 4648 Base32 string to Buffer.
 * @param {string} str
 * @returns {Buffer}
 */
export function base32Decode(str) {
  const cleanStr = str.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < cleanStr.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleanStr[i]);
    if (idx === -1) {
      throw new Error(`Invalid Base32 character: ${cleanStr[i]}`);
    }

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a random 20-byte Base32 secret for TOTP.
 * @returns {string}
 */
export function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

/**
 * Generates standard otpauth:// URI for QR code generation.
 * @param {string} email
 * @param {string} secret
 * @returns {string}
 */
export function generateTotpUri(email, secret) {
  const encodedEmail = encodeURIComponent(email);
  return `otpauth://totp/FitnessHub:${encodedEmail}?secret=${secret}&issuer=FitnessHub&digits=6&period=30`;
}

/**
 * Generates 6-digit TOTP code for a secret and timestamp (RFC 6238).
 * @param {string} secret
 * @param {number} [timeMs=Date.now()]
 * @returns {string}
 */
export function generateTotpCode(secret, timeMs = Date.now()) {
  const key = base32Decode(secret);
  const counter = Math.floor(timeMs / 1000 / 30);

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000;

  return codeInt.toString().padStart(6, '0');
}

/**
 * Verifies 6-digit TOTP code allowing ±1 step drift window (±30s).
 * @param {string} secret
 * @param {string} code
 * @param {number} [timeMs=Date.now()]
 * @param {number} [window=1]
 * @returns {boolean}
 */
export function verifyTotpCode(secret, code, timeMs = Date.now(), window = 1) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
    return false;
  }

  const cleanCode = code.trim();

  for (let i = -window; i <= window; i++) {
    const stepTime = timeMs + i * 30 * 1000;
    const expected = generateTotpCode(secret, stepTime);
    if (crypto.timingSafeEqual(Buffer.from(cleanCode), Buffer.from(expected))) {
      return true;
    }
  }

  return false;
}

/**
 * Generates 10 single-use recovery codes (SECURITY S-15).
 * Formatted as XXXX-XXXX with SHA-256 hashes for storage.
 * @param {number} [count=10]
 * @returns {{ rawCodes: string[], hashedCodes: Buffer[] }}
 */
export function generateRecoveryCodes(count = 10) {
  const rawCodes = [];
  const hashedCodes = [];

  for (let i = 0; i < count; i++) {
    const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
    const hash = crypto.createHash('sha256').update(formatted).digest();

    rawCodes.push(formatted);
    hashedCodes.push(hash);
  }

  return { rawCodes, hashedCodes };
}
