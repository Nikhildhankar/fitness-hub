import { classify } from './classify.js';
import { createPrng } from './prng.js';

/**
 * Generate targeted warm-up movements matching planned main exercises and respecting injuries.
 * PRD 5.3: Warm-up is 10-15% of workout time (min 3m if loaded). Zero blocked movements.
 *
 * @param {Object} params
 * @param {Array} params.mainExercises - Planned main workout exercises
 * @param {Array} [params.injuries=[]] - User injuries
 * @param {Array} [params.libraryExercises=[]] - Available exercises in library
 * @param {Array} [params.rules=[]] - Clinical rules
 * @param {number} [params.workoutMinutes=45] - Total planned workout duration
 * @param {Object} [params.prng=null] - Optional PRNG instance
 * @returns {Object} Warm-up section with items and total duration
 */
export function generateWarmUp({
  mainExercises = [],
  injuries = [],
  libraryExercises = [],
  rules = [],
  workoutMinutes = 45,
  prng = null
}) {
  const rng = prng || createPrng(12345);

  // Check if any main exercise is loaded
  const hasLoadedExercise = mainExercises.some(
    (e) => e.is_loaded || (e.equipment && e.equipment.some((eq) => eq !== 'bodyweight'))
  );

  // Target warm-up time: 10-15% of total time. Min 3 min (180s) if loaded.
  const baseMinutes = Math.max(3, Math.round(workoutMinutes * 0.12));
  const minSeconds = hasLoadedExercise ? 180 : 120;
  const targetSeconds = Math.max(minSeconds, baseMinutes * 60);

  // Extract all regions loaded by main exercises
  const targetedRegions = new Set();
  for (const ex of mainExercises) {
    if (Array.isArray(ex.body_regions)) {
      for (const r of ex.body_regions) {
        targetedRegions.add(r);
      }
    }
  }

  // Filter library for warm-up candidates (mobility, activation, light bodyweight)
  const candidates = [];
  for (const ex of libraryExercises) {
    const isMobility = ex.movement_pattern === 'mobility' || ex.movement_pattern === 'activation';
    const isLightBodyweight =
      (!ex.equipment || ex.equipment.length === 0 || ex.equipment.includes('bodyweight')) &&
      (ex.difficulty === 1 || ex.is_loaded === false);

    if (!isMobility && !isLightBodyweight) {
      continue;
    }

    // Safety check: NEVER include blocked or review_required exercises in warm-up
    const classification = classify(ex, injuries, rules);
    if (classification.action === 'block' || classification.action === 'review_required') {
      continue;
    }

    // Score relevance to targeted regions
    let relevanceScore = 0;
    if (Array.isArray(ex.body_regions)) {
      for (const r of ex.body_regions) {
        if (targetedRegions.has(r)) {
          relevanceScore += 10;
        }
      }
    }

    candidates.push({
      exercise: ex,
      classification,
      relevanceScore
    });
  }

  // Shuffle and sort by relevance
  const shuffled = rng.shuffle(candidates);
  shuffled.sort((a, b) => b.relevanceScore - a.relevanceScore);

  const selected = [];
  let currentSeconds = 0;

  for (const item of shuffled) {
    if (currentSeconds >= targetSeconds) {
      break;
    }

    // Allocate 60s per warm-up movement (e.g., dynamic mobility / activation)
    const itemDuration = 60;
    selected.push({
      exercise: item.exercise,
      durationSeconds: itemDuration,
      action: item.classification.action,
      reasons: item.classification.reasons,
      instructions: `Warm-up dynamic mobility: 1-2 sets of 8-10 controlled reps or 45-60s active mobilization.`
    });
    currentSeconds += itemDuration;
  }

  // Fallback: If no candidate was found from library, provide generic safe bodyweight mobility drills
  if (selected.length === 0) {
    const fallbackDrills = [
      {
        id: 'cat-cow',
        name: 'Cat-Cow Mobilization',
        body_regions: ['lower_back', 'thoracic_spine'],
        is_loaded: false
      },
      {
        id: 'arm-circles',
        name: 'Arm Circles & Hugs',
        body_regions: ['shoulder_l', 'shoulder_r'],
        is_loaded: false
      },
      {
        id: 'hip-openers',
        name: 'Standing Hip Openers',
        body_regions: ['hip_l', 'hip_r'],
        is_loaded: false
      }
    ];

    for (const drill of fallbackDrills) {
      const cls = classify(drill, injuries, rules);
      if (cls.action !== 'block' && cls.action !== 'review_required') {
        selected.push({
          exercise: drill,
          durationSeconds: 60,
          action: cls.action,
          reasons: cls.reasons,
          instructions: 'Gentle mobility mobilization.'
        });
        currentSeconds += 60;
      }
    }
  }

  // Ensure minimum duration if loaded exercises are present
  const finalDuration = Math.max(currentSeconds, hasLoadedExercise ? 180 : currentSeconds);

  return {
    hasLoadedExercise,
    targetDurationSeconds: targetSeconds,
    durationSeconds: finalDuration,
    exercises: selected
  };
}
