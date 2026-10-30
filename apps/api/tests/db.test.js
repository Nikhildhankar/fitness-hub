import { describe, it, expect, afterAll } from 'vitest';
import { db, pool, sql } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

describe('Database Connectivity and Schema Validation (PLAT-01)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('verifies migration is idempotent', async () => {
    const result = await migrate();
    expect(result.applied).toBe(false);
  });

  it('verifies core user-owned tables exist in PostgreSQL schema', async () => {
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `.execute(db);

    const tableNames = tables.rows.map((r) => r.table_name);

    expect(tableNames).toContain('users');
    expect(tableNames).toContain('user_data_keys');
    expect(tableNames).toContain('consent_ledger');
    expect(tableNames).toContain('injuries');
    expect(tableNames).toContain('workout_sessions');
    expect(tableNames).toContain('exercise_sets');
    expect(tableNames).toContain('check_ins');
    expect(tableNames).toContain('rehab_protocols');
    expect(tableNames).not.toContain('coach_conversations');
    expect(tableNames).not.toContain('ai_usage');
    expect(tableNames).toContain('safety_event');
  });

  it('verifies database role app exists and readonly_ai is removed', async () => {
    const roles = await sql`
      SELECT rolname FROM pg_roles WHERE rolname IN ('app', 'readonly_ai')
    `.execute(db);

    const roleNames = roles.rows.map((r) => r.rolname);
    expect(roleNames).toContain('app');
    expect(roleNames).not.toContain('readonly_ai');
  });

  it('verifies app_user_id() helper function exists and returns NULL without context', async () => {
    const res = await sql`SELECT app_user_id() AS current_user`.execute(db);
    expect(res.rows[0].current_user).toBeNull();
  });
});
