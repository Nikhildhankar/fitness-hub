import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load .env file from root or local workspace
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .transform((v) => v.trim().replace(/\/+$/, '')),

  // Database
  DATABASE_URL: z.string().default('postgres://postgres:postgres@localhost:5432/fitness_hub'),
  POSTGRES_USER: z.string().default('postgres'),
  POSTGRES_PASSWORD: z.string().default('postgres'),
  POSTGRES_DB: z.string().default('fitness_hub'),
  POSTGRES_PORT: z.coerce.number().default(5432),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_PORT: z.coerce.number().default(6379),

  // Object Storage (S3 / MinIO)
  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY_ID: z.string().default('minioadmin'),
  S3_SECRET_ACCESS_KEY: z.string().default('minioadmin'),
  S3_BUCKET_NAME: z.string().default('fitness-hub-media'),

  // Mailer (Supports local Mailpit or production AWS SES / Postmark / Resend)
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_SECURE: z
    .preprocess(
      (v) => (typeof v === 'string' ? v.toLowerCase() === 'true' : Boolean(v)),
      z.boolean()
    )
    .default(false),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  EMAIL_FROM: z.string().default('no-reply@fitnesshub.local'),

  // Security Secrets (Must be 32+ characters in production)
  SESSION_SECRET: z
    .string()
    .min(32)
    .default('dev_session_secret_min_32_characters_long_for_fitness_hub'),
  CSRF_SECRET: z.string().min(32).default('dev_csrf_secret_min_32_characters_long_for_fitness_hub'),
  ENCRYPTION_MASTER_KEY: z
    .string()
    .min(32)
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  throw new Error('Environment configuration validation failed');
}

export const config = parsed.data;

// Fail-fast guard in production mode
if (config.NODE_ENV === 'production') {
  if (config.SESSION_SECRET.includes('dev_') || config.SESSION_SECRET.includes('default')) {
    throw new Error('FATAL: Default or dev SESSION_SECRET detected in production environment.');
  }
  if (config.CSRF_SECRET.includes('dev_') || config.CSRF_SECRET.includes('default')) {
    throw new Error('FATAL: Default or dev CSRF_SECRET detected in production environment.');
  }
  if (
    config.ENCRYPTION_MASTER_KEY.includes('dev_') ||
    config.ENCRYPTION_MASTER_KEY.includes('default') ||
    config.ENCRYPTION_MASTER_KEY.startsWith('0123456789abcdef')
  ) {
    throw new Error(
      'FATAL: Default or dev ENCRYPTION_MASTER_KEY detected in production environment.'
    );
  }
  if (config.DATABASE_URL.includes('postgres:postgres@localhost')) {
    throw new Error('FATAL: Default localhost DATABASE_URL detected in production environment.');
  }
  if (config.WEB_ORIGIN.includes('localhost:5173')) {
    throw new Error('FATAL: Default localhost WEB_ORIGIN detected in production environment.');
  }
  if (config.S3_ACCESS_KEY_ID === 'minioadmin' || config.S3_SECRET_ACCESS_KEY === 'minioadmin') {
    throw new Error('FATAL: Default MinIO S3 credentials detected in production environment.');
  }
}
