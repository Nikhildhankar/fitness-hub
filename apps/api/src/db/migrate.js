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

    if (rows.length > 0) {
      logger.info('Migration 001_initial_schema already applied. Skipping.');
      return { applied: false, version: '001_initial_schema' };
    }

    // Run schema.sql inside a single transaction
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(
      'INSERT INTO schema_migrations (version) VALUES ($1)',
      ['001_initial_schema']
    );
    await client.query('COMMIT');

    logger.info('Migration 001_initial_schema executed and committed successfully.');
    return { applied: true, version: '001_initial_schema' };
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
