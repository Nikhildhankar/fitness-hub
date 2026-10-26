import { z } from 'zod';
import {
  BODY_REGIONS,
  STRESS_TAGS,
  MOVEMENT_PATTERNS,
  PLACES
} from '@fitness-hub/shared';

export const bodyRegionTagSchema = z.object({
  region: z.enum(BODY_REGIONS),
  region_role: z.enum(['primary', 'secondary'])
});

export const exerciseContentSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(2).max(100),
  name: z.string().min(2).max(120),
  difficulty: z.number().int().min(1).max(5),
  equipment: z.array(z.string()).default([]),
  places: z.array(z.enum(PLACES)).default([]),
  movement_pattern: z.enum(MOVEMENT_PATTERNS),
  primary_muscles: z.array(z.string()).min(1),
  secondary_muscles: z.array(z.string()).default([]),
  steps: z.array(z.string()),
  mistakes: z.array(z.string()),
  cues: z.array(z.string()),
  tempo: z.string().nullable().optional(),
  default_prescription: z.record(z.any()).nullable().optional(),
  is_loaded: z.boolean().default(false),
  status: z.enum(['draft', 'in_review', 'published', 'archived']).default('draft'),
  reviewer: z
    .object({
      id: z.string().uuid().optional(),
      name: z.string().optional(),
      credential: z.string().optional(),
      registration_no: z.string().optional()
    })
    .nullable()
    .optional(),
  reviewed_on: z.string().nullable().optional(),
  aliases: z.array(z.string()).default([]),
  body_regions: z.array(bodyRegionTagSchema).default([]),
  stress_tags: z.array(z.enum(STRESS_TAGS)).default([])
});

/**
 * Validates exercise content and enforces hiding rules (PRD W2, I2):
 * - If steps are empty, mistakes < 3, cues are missing, or missing required body_region/stress_tag,
 *   the exercise cannot be published and is automatically downgraded to 'draft'.
 */
export function validateExerciseContent(rawData) {
  const parseResult = exerciseContentSchema.safeParse(rawData);
  if (!parseResult.success) {
    return {
      isValid: false,
      status: 'draft',
      errors: parseResult.error.errors,
      data: rawData
    };
  }

  const exercise = { ...parseResult.data };
  const hidingReasons = [];

  if (!exercise.steps || exercise.steps.length < 1) {
    hidingReasons.push('Steps are required');
  }

  if (!exercise.mistakes || exercise.mistakes.length < 3) {
    hidingReasons.push('At least 3 common mistakes are required (PRD W2)');
  }

  if (!exercise.cues || exercise.cues.length < 1) {
    hidingReasons.push('Form cues are required');
  }

  if (!exercise.body_regions || exercise.body_regions.length < 1) {
    hidingReasons.push('At least one body region tag is required (PRD I2)');
  }

  if (!exercise.stress_tags || exercise.stress_tags.length < 1) {
    hidingReasons.push('At least one stress tag is required (PRD I2)');
  }

  // If published was requested but required fields/reviewer are missing, downgrade to draft
  if (hidingReasons.length > 0) {
    exercise.status = 'draft';
    return {
      isValid: false,
      isHiding: true,
      status: 'draft',
      reasons: hidingReasons,
      exercise
    };
  }

  return {
    isValid: true,
    isHiding: false,
    status: exercise.status,
    exercise
  };
}
