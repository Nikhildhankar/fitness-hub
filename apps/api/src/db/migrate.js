import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from '../config/env.js';
import { logger } from '../logger/logger.js';

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const schemaPath = path.resolve(__dirname, '../../../../db/schema.sql');
  const schemaSql = await fs.readFile(schemaPath, 'utf-8');

  const client = new Client({
    connectionString: config.DATABASE_URL
  });

  await client.connect();

  try {
    logger.info('Starting database migration...');

    // Migration metadata tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const { rows } = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['001_initial_schema']
    );

    if (rows.length === 0) {
      // Run schema.sql inside a single transaction
      await client.query('BEGIN');
      await client.query(schemaSql);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['001_initial_schema']
      );
      await client.query('COMMIT');
      logger.info('Migration 001_initial_schema executed and committed successfully.');
    } else {
      logger.info('Migration 001_initial_schema already applied. Skipping.');
    }

    // Migration 002: pg_trgm extension and exercise search indexes
    const mig002 = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['002_exercise_trgm_indexes']
    );

    if (mig002.rows.length === 0) {
      logger.info('Applying migration 002_exercise_trgm_indexes...');
      await client.query('BEGIN');
      await client.query(`
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
        CREATE INDEX IF NOT EXISTS exercises_name_trgm_idx ON exercises USING gin (name gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS exercise_alias_trgm_idx ON exercise_alias USING gin (alias gin_trgm_ops);
      `);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['002_exercise_trgm_indexes']
      );
      await client.query('COMMIT');
      logger.info('Migration 002_exercise_trgm_indexes applied successfully.');
    }

    // Migration 003: user_onboarding table
    const mig003 = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['003_user_onboarding']
    );

    if (mig003.rows.length === 0) {
      logger.info('Applying migration 003_user_onboarding...');
      await client.query('BEGIN');
      await client.query(`
        CREATE TABLE IF NOT EXISTS user_onboarding (
          user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          current_step smallint NOT NULL DEFAULT 1,
          step_data jsonb NOT NULL DEFAULT '{}'::jsonb,
          completed_at timestamptz,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        );
        ALTER TABLE user_onboarding ENABLE ROW LEVEL SECURITY;
        ALTER TABLE user_onboarding FORCE ROW LEVEL SECURITY;
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_policies WHERE tablename = 'user_onboarding' AND policyname = 'owner_isolation'
          ) THEN
            CREATE POLICY owner_isolation ON user_onboarding USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
          END IF;
        END $$;
        GRANT SELECT, INSERT, UPDATE, DELETE ON user_onboarding TO app;
      `);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['003_user_onboarding']
      );
      await client.query('COMMIT');
      logger.info('Migration 003_user_onboarding applied successfully.');
    }

    // Migration 004: plan and profile version tracking (S-72, PRD 5.1, Task C)
    const mig004 = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['004_plan_versions']
    );

    if (mig004.rows.length === 0) {
      logger.info('Applying migration 004_plan_versions...');
      await client.query('BEGIN');
      await client.query(`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_version integer NOT NULL DEFAULT 1;
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS profile_version integer NOT NULL DEFAULT 1;
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS rule_version text NOT NULL DEFAULT '1.0';
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS content_version text NOT NULL DEFAULT '1.0';
      `);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['004_plan_versions']
      );
      await client.query('COMMIT');
      logger.info('Migration 004_plan_versions applied successfully.');
    }

    // Migration 005: session snapshot at start (Phase D, PRD 6.3)
    const mig005 = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['005_session_snapshot']
    );

    if (mig005.rows.length === 0) {
      logger.info('Applying migration 005_session_snapshot...');
      await client.query('BEGIN');
      await client.query(`
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS plan_snapshot jsonb;
      `);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['005_session_snapshot']
      );
      await client.query('COMMIT');
      logger.info('Migration 005_session_snapshot applied successfully.');
    }

    // Migration 006: complete drop of AI coach tables and readonly_ai role
    const mig006 = await client.query(
      'SELECT version FROM schema_migrations WHERE version = $1',
      ['006_drop_ai_tables']
    );

    if (mig006.rows.length === 0) {
      logger.info('Applying migration 006_drop_ai_tables...');
      await client.query('BEGIN');
      await client.query(`
        DROP TABLE IF EXISTS coach_plans CASCADE;
        DROP TABLE IF EXISTS coach_messages CASCADE;
        DROP TABLE IF EXISTS coach_conversations CASCADE;
        DROP TABLE IF EXISTS ai_usage CASCADE;
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly_ai') THEN
            REVOKE ALL ON ALL TABLES IN SCHEMA public FROM readonly_ai;
            REVOKE USAGE ON SCHEMA public FROM readonly_ai;
            DROP ROLE readonly_ai;
          END IF;
        END $$;
      `);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        ['006_drop_ai_tables']
      );
      await client.query('COMMIT');
      logger.info('Migration 006_drop_ai_tables applied successfully.');
      return { applied: true, version: '006_drop_ai_tables' };
    }

    return { applied: false, version: '006_drop_ai_tables' };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error({ err }, 'Database migration failed');
    throw err;
  } finally {
    await client.end();
  }
}

// Allow direct CLI execution
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate()
    .then((result) => {
      console.log('Migration finished:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
