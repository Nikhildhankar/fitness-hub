import { z } from 'zod';
import crypto from 'node:crypto';

/**
 * Clinical Rehab Protocol Validation & Content Guardrails (REHAB-10, REHAB-13, S-12)
 *
 * Rules:
 * 1. The app and AI never author clinical content.
 * 2. Any protocol containing 'REVIEWER' placeholders is strictly unpublishable.
 * 3. Publishing requires active reviewer credentials, source citation, and review date.
 * 4. Content unreviewed after 24 months is marked for review / hidden.
 */

export const BODY_REGIONS = [
  'neck',
  'upper_back',
  'lower_back',
  'shoulder_l',
  'shoulder_r',
  'elbow_l',
  'elbow_r',
  'wrist_hand_l',
  'wrist_hand_r',
  'chest',
  'core',
  'hip_l',
  'hip_r',
  'knee_l',
  'knee_r',
  'ankle_foot_l',
  'ankle_foot_r'
];

export const GRADUATION_CRITERIA_TYPES = [
  'pain_max',
  'sessions_completed',
  'days_in_phase_min',
  'rom_self_report',
  'strength_test_self_report'
];

export const graduationCriterionSchema = z.object({
  type: z.enum([
    'pain_max',
    'sessions_completed',
    'days_in_phase_min',
    'rom_self_report',
    'strength_test_self_report'
  ]),
  value: z.union([z.number(), z.string(), z.boolean()]),
  description: z.string().optional()
});

export const rehabExerciseInputSchema = z.object({
  exercise_slug: z.string().optional(),
  exercise_id: z.string().uuid().optional(),
  dose: z.object({
    sets: z.number().int().min(1).max(20),
    reps: z.union([z.number().int(), z.string()]).optional(),
    hold_s: z.number().int().optional(),
    rest_s: z.number().int().optional()
  }),
  cues: z.array(z.string().min(1)).min(1),
  stop_rules: z.array(z.string().min(1)).min(1),
  kind: z.enum(['rehab', 'stretch', 'mobility', 'prehab']).default('rehab'),
  easier: z.string().nullable().optional(),
  harder: z.string().nullable().optional()
});

export const rehabPhaseInputSchema = z.object({
  position: z.number().int().min(1).max(10),
  name: z.string().min(2),
  goals: z.array(z.string().min(1)).min(1),
  frequency: z.string().min(2),
  stop_threshold: z.object({
    pain_max: z.number().min(0).max(10)
  }),
  graduation_criteria: z.array(graduationCriterionSchema).min(1),
  exercises: z.array(rehabExerciseInputSchema).min(1)
});

export const protocolInputSchema = z.object({
  slug: z
    .string()
    .min(3)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  area: z.enum(BODY_REGIONS),
  title: z.string().min(5),
  audience: z.string().min(10),
  exclusions: z.array(z.string().min(1)).min(1),
  red_flags: z.array(z.string().min(1)).min(1),
  source: z.string().optional().nullable(),
  reviewer: z
    .object({
      name: z.string().min(2),
      credential: z.string().min(2),
      registration_no: z.string().optional().nullable()
    })
    .optional()
    .nullable(),
  reviewed_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional()
    .nullable(),
  status: z.enum(['draft', 'in_review', 'published', 'retired']).default('draft'),
  phases: z.array(rehabPhaseInputSchema).min(3, 'Rehab protocol must define at least 3 phases')
});

export const publishRequestSchema = z.object({
  reviewerId: z.string().uuid('reviewerId must be a valid UUID'),
  source: z.string().min(5, 'Clinical source must be specified'),
  reviewedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'reviewedOn must be YYYY-MM-DD')
});

/**
 * Recursively scans an object or string for 'REVIEWER' placeholders.
 * @param {unknown} val
 * @returns {string | null} First offending placeholder field description or null
 */
export function findReviewerPlaceholder(val, path = '') {
  if (typeof val === 'string') {
    if (/(^|\W)REVIEWER(\W|$)/i.test(val) || val.toUpperCase().includes('REVIEWER')) {
      return path || 'root';
    }
    return null;
  }
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      const match = findReviewerPlaceholder(val[i], `${path}[${i}]`);
      if (match) return match;
    }
    return null;
  }
  if (val && typeof val === 'object') {
    for (const [key, prop] of Object.entries(val)) {
      const match = findReviewerPlaceholder(prop, path ? `${path}.${key}` : key);
      if (match) return match;
    }
  }
  return null;
}

/**
 * Computes a deterministic SHA-256 content hash of the protocol.
 * @param {object} protocol
 * @returns {Buffer} 32-byte sha256 buffer
 */
export function computeProtocolContentHash(protocol) {
  const canonical = JSON.stringify(protocol, Object.keys(protocol).sort());
  return crypto.createHash('sha256').update(canonical).digest();
}

/**
 * Checks for protocols where reviewed_on is older than 24 months,
 * retiring or marking them for review (REHAB-13, H9).
 * @param {object} client - pg pool or client
 */
export async function checkContentReviewExpiry(client) {
  const res = await client.query(
    `UPDATE rehab_protocols
     SET status = 'retired'
     WHERE status = 'published'
       AND reviewed_on < NOW() - INTERVAL '24 months'
     RETURNING id, slug, title, reviewed_on`
  );
  return res.rows;
}
