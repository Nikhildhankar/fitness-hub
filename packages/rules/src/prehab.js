// Pure prehab block generator & session inserter (zero I/O, deterministic)
import { classify } from './classify.js';

export const DEFAULT_PREHAB_MOVEMENTS = [
  {
    id: 'prehab-bird-dog',
    name: 'Bird-Dog Stability Hold',
    body_regions: ['lower_back', 'core', 'hip_l', 'hip_r'],
    kind: 'prehab',
    dose: { sets: 2, reps: 8, hold_s: 3, rest_s: 15 },
    cues: [
      'Neutral lumbar spine, no tilting hips',
      'Reach opposite arm and leg long without hyperextending'
    ]
  },
  {
    id: 'prehab-glute-bridge',
    name: 'Double Leg Glute Bridge Hold',
    body_regions: ['lower_back', 'glutes', 'hip_l', 'hip_r'],
    kind: 'prehab',
    dose: { sets: 2, reps: 10, hold_s: 3, rest_s: 15 },
    cues: ['Drive through heels, squeeze glutes at top', 'Avoid arching through lower back']
  },
  {
    id: 'prehab-band-external-rotation',
    name: 'Banded Shoulder External Rotation',
    body_regions: ['shoulder_l', 'shoulder_r'],
    kind: 'prehab',
    dose: { sets: 2, reps: 12, hold_s: 1, rest_s: 20 },
    cues: ['Elbow pinned to ribcage at 90 degrees', 'Rotate forearm outward smoothly with control']
  },
  {
    id: 'prehab-scapular-wall-slides',
    name: 'Scapular Wall Slides',
    body_regions: ['shoulder_l', 'shoulder_r', 'upper_back'],
    kind: 'prehab',
    dose: { sets: 2, reps: 10, hold_s: 2, rest_s: 15 },
    cues: ['Keep forearms and lower back in contact with wall', 'Reach upward into a Y shape']
  },
  {
    id: 'prehab-spanish-squat-isometric',
    name: 'Spanish Squat Isometric Hold',
    body_regions: ['knee_l', 'knee_r', 'quads'],
    kind: 'prehab',
    dose: { sets: 3, reps: 1, hold_s: 30, rest_s: 30 },
    cues: ['Band behind knees, shin vertical', 'Sit back into 60 degree squat and hold firmly']
  },
  {
    id: 'prehab-tibialis-raise',
    name: 'Wall Tibialis Raise',
    body_regions: ['ankle_l', 'ankle_r', 'shins'],
    kind: 'prehab',
    dose: { sets: 2, reps: 15, hold_s: 1, rest_s: 15 },
    cues: ['Back against wall, pull toes up toward shins as high as possible', 'Control descent']
  }
];

/**
 * Generates a targeted 5-10 minute prehab block for injured or vulnerable areas (REHAB-04).
 *
 * @param {Object} params
 * @param {Array<Object>} [params.injuries=[]] - Active user injuries
 * @param {Array<Object>} [params.libraryExercises=[]] - Available exercises in db
 * @param {Array<Object>} [params.rules=[]] - Injury classification rules
 * @param {number} [params.maxMinutes=8] - Target prehab duration (5 to 10 min)
 * @returns {Object|null} Prehab block { durationSeconds, exercises } or null if no injuries
 */
export function generatePrehabBlock({
  injuries = [],
  libraryExercises = [],
  rules = [],
  maxMinutes = 8
}) {
  if (!Array.isArray(injuries) || injuries.length === 0) {
    return null;
  }

  const targetMinutes = Math.min(10, Math.max(5, Number(maxMinutes) || 8));
  const maxBudgetSeconds = targetMinutes * 60;

  // Extract all injured body regions and normalize injuries
  const injuredRegions = new Set();
  const normalizedInjuries = [];
  for (const inj of injuries) {
    const area = inj.area || inj.body_region || inj.body_region_code || inj.body_part;
    if (area) {
      injuredRegions.add(area);
      normalizedInjuries.push({ ...inj, area });
    }
  }

  const pool = [
    ...libraryExercises.filter((e) => e.kind === 'prehab'),
    ...DEFAULT_PREHAB_MOVEMENTS
  ];

  const eligibleCandidates = [];
  const seenIds = new Set();

  for (const item of pool) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);

    // Strict safety check: Never include blocked or review_required movements
    const classification = classify(item, normalizedInjuries, rules);
    if (classification.action === 'block' || classification.action === 'review_required') {
      continue;
    }

    // Check if relevant to any injured region
    const targetsInjuredRegion =
      Array.isArray(item.body_regions) &&
      item.body_regions.some(
        (r) =>
          injuredRegions.has(r) ||
          Array.from(injuredRegions).some((ir) => ir.startsWith(r) || r.startsWith(ir))
      );

    if (targetsInjuredRegion) {
      eligibleCandidates.push({
        item,
        classification
      });
    }
  }

  if (eligibleCandidates.length === 0) {
    return null;
  }

  const exercises = [];
  let currentSeconds = 0;

  for (const { item, classification } of eligibleCandidates) {
    if (currentSeconds >= maxBudgetSeconds) break;

    const sets = item.dose?.sets || 2;
    const reps = item.dose?.reps || 10;
    const holdS = item.dose?.hold_s || 2;
    const restS = item.dose?.rest_s || 15;

    const duration = sets * (holdS > 0 ? holdS : reps * 3) + (sets - 1) * restS;

    exercises.push({
      exercise: {
        id: item.id,
        name: item.name,
        body_regions: item.body_regions,
        kind: 'prehab'
      },
      dose: item.dose,
      cues: item.cues || [],
      estimatedDurationSeconds: duration,
      action: classification.action,
      reasons: classification.reasons
    });

    currentSeconds += duration;
  }

  return {
    targetMinutes,
    durationSeconds: currentSeconds,
    exercises
  };
}

/**
 * Inserts a prehab block into an existing workout session plan between warmup and main.
 *
 * @param {Object} params
 * @param {Object} params.sessionPlan - Workout session object from generator
 * @param {Object} params.prehabBlock - Generated prehab block
 * @returns {Object} Updated session plan with prehab section
 */
export function insertPrehabBlock({ sessionPlan, prehabBlock }) {
  if (!sessionPlan) {
    throw new Error('sessionPlan is required to insert prehab block');
  }

  if (!prehabBlock || !Array.isArray(prehabBlock.exercises) || prehabBlock.exercises.length === 0) {
    return sessionPlan;
  }

  const existingEstimated =
    sessionPlan.estimatedTotalSeconds ||
    (sessionPlan.warmup?.durationSeconds || 0) +
      (sessionPlan.main?.durationSeconds || 0) +
      (sessionPlan.cooldown?.durationSeconds || 0);

  return {
    ...sessionPlan,
    prehab: {
      durationSeconds: prehabBlock.durationSeconds,
      exercises: prehabBlock.exercises
    },
    estimatedTotalSeconds: existingEstimated + prehabBlock.durationSeconds
  };
}
