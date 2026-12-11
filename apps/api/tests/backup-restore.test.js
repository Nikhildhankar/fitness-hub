import { describe, it, expect, afterAll } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import pg from 'pg';
import { config } from '../src/config/env.js';

const execFileAsync = promisify(execFile);

describe('Database Backup & Restore Drill (SECURITY S-56, Phase F Gate)', () => {
  const drillDbName = `fitness_hub_drill_${Date.now()}`;
  const parsedDbUrl = new URL(config.DATABASE_URL);
  const drillUrlObj = new URL(config.DATABASE_URL);
  drillUrlObj.pathname = `/${drillDbName}`;
  const drillDbUrl = drillUrlObj.toString();
  const pgCliEnv = {
    ...process.env,
    PGHOST: parsedDbUrl.hostname || 'localhost',
    PGPORT: parsedDbUrl.port || '5432',
    PGUSER: parsedDbUrl.username || 'postgres',
    PGPASSWORD: parsedDbUrl.password || ''
  };

  afterAll(async () => {
    try {
      await execFileAsync('dropdb', ['--if-exists', drillDbName], { env: pgCliEnv });
    } catch {
      // Ignore cleanup error if DB wasn't created
    }
  });

  it('performs pg_dump backup snapshot and verifies RLS policies are preserved in dump', async () => {
    // 1. Run pg_dump to produce schema backup
    const { stdout: dumpSql } = await execFileAsync('pg_dump', [
      config.DATABASE_URL,
      '--schema-only',
      '--no-owner',
      '--no-privileges'
    ]);

    expect(dumpSql).toBeDefined();
    expect(dumpSql.length).toBeGreaterThan(1000);

    // Verify critical tables exist in the dump
    expect(dumpSql).toContain('CREATE TABLE public.users');
    expect(dumpSql).toContain('CREATE TABLE public.injuries');
    expect(dumpSql).toContain('CREATE TABLE public.consent_ledger');
    expect(dumpSql).toContain('CREATE TABLE public.progress_photos');

    // Verify Row-Level Security definitions are preserved
    expect(dumpSql).toMatch(/ALTER TABLE.*ENABLE ROW LEVEL SECURITY/);
    expect(dumpSql).toMatch(/ALTER TABLE.*FORCE ROW LEVEL SECURITY/);
    expect(dumpSql).toMatch(/CREATE POLICY.*owner_isolation/);
  });

  it('encrypts backup snapshot with AES-256-GCM and verifies decryption integrity', async () => {
    const { stdout: dumpSql } = await execFileAsync('pg_dump', [
      config.DATABASE_URL,
      '--schema-only',
      '--no-owner'
    ]);

    // Encrypt snapshot (simulating encrypted backup retention S-56)
    const backupKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', backupKey, iv);
    const encrypted = Buffer.concat([cipher.update(dumpSql, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    expect(encrypted.length).toBeGreaterThan(0);

    // Decrypt snapshot
    const decipher = crypto.createDecipheriv('aes-256-gcm', backupKey, iv);
    decipher.setAuthTag(tag);
    const decrypted = decipher.update(encrypted) + decipher.final('utf8');

    expect(decrypted).toBe(dumpSql);
  });

  it('executes a full restore drill into an isolated test database and verifies RLS & schema', async () => {
    // 1. Create temporary drill database
    await execFileAsync('createdb', [drillDbName], { env: pgCliEnv });

    // 2. Dump schema from source database
    const { stdout: dumpSql } = await execFileAsync('pg_dump', [
      config.DATABASE_URL,
      '--schema-only',
      '--no-owner'
    ]);

    // 3. Encrypt and decrypt snapshot (full backup pipeline simulation)
    const backupKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', backupKey, iv);
    const encrypted = Buffer.concat([cipher.update(dumpSql, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    const decipher = crypto.createDecipheriv('aes-256-gcm', backupKey, iv);
    decipher.setAuthTag(tag);
    const decryptedSql = decipher.update(encrypted) + decipher.final('utf8');

    // 4. Restore decrypted SQL dump into drill database using psql
    const psqlProcess = execFile('psql', [drillDbUrl]);
    psqlProcess.stdin.write(decryptedSql);
    psqlProcess.stdin.end();

    await new Promise((resolve, reject) => {
      psqlProcess.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`psql restore exited with code ${code}`));
      });
      psqlProcess.on('error', reject);
    });

    // 5. Connect to restored drill database and verify tables and RLS
    const drillPool = new pg.Pool({ connectionString: drillDbUrl });
    const client = await drillPool.connect();

    try {
      const tablesRes = await client.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
      );
      const tableNames = tablesRes.rows.map((r) => r.tablename);

      expect(tableNames).toContain('users');
      expect(tableNames).toContain('injuries');
      expect(tableNames).toContain('consent_ledger');
      expect(tableNames).toContain('progress_photos');
      expect(tableNames).toContain('workout_sessions');
      expect(tableNames).toContain('exercises');

      // Verify Row-Level Security is active on restored database
      const rlsRes = await client.query(
        `SELECT relname, relrowsecurity, relforcerowsecurity
         FROM pg_class
         WHERE relname IN ('injuries', 'consent_ledger', 'progress_photos')`
      );

      for (const row of rlsRes.rows) {
        expect(row.relrowsecurity).toBe(true);
        expect(row.relforcerowsecurity).toBe(true);
      }
    } finally {
      client.release();
      await drillPool.end();
      // Drop drill database
      await execFileAsync('dropdb', [drillDbName], { env: pgCliEnv });
    }
  });
});
