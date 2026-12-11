import { describe, it, expect } from 'vitest';
import { Writable } from 'node:stream';
import { createLogger } from '../src/logger/logger.js';

describe('Logger Redaction (SECURITY S-86)', () => {
  it('redacts passwords, tokens, injury notes, and sensitive bodies', async () => {
    let output = '';
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString();
        callback();
      }
    });

    const testLogger = createLogger(destination);

    testLogger.info(
      {
        user: 'test-user',
        password: 'superSecretPassword123',
        token: 'jwt.token.secretvalue',
        injury: 'ACL rupture right knee',
        dob: '1990-01-01',
        symptoms: 'sharp stabbing pain',
        req: {
          headers: {
            authorization: 'Bearer secret_token',
            cookie: 'session_id=secret_cookie_val'
          },
          body: {
            note: 'personal medical note'
          }
        }
      },
      'Sensitive log entry'
    );

    // Parse emitted log output
    const logObj = JSON.parse(output.trim());

    // Verified that sensitive fields are redacted
    expect(logObj.password).toBe('[REDACTED]');
    expect(logObj.token).toBe('[REDACTED]');
    expect(logObj.injury).toBe('[REDACTED]');
    expect(logObj.dob).toBe('[REDACTED]');
    expect(logObj.symptoms).toBe('[REDACTED]');
    expect(logObj.req.headers.authorization).toBe('[REDACTED]');
    expect(logObj.req.headers.cookie).toBe('[REDACTED]');
    expect(logObj.req.body).toBe('[REDACTED]');

    // Ensure raw secrets never appear anywhere in raw output
    expect(output).not.toContain('superSecretPassword123');
    expect(output).not.toContain('jwt.token.secretvalue');
    expect(output).not.toContain('ACL rupture');
    expect(output).not.toContain('sharp stabbing pain');
    expect(output).not.toContain('secret_cookie_val');
  });
});
