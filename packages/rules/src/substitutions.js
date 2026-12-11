import { classify } from './classify.js';

/**
 * Rank safe substitutions for a given target exercise.
 * Strictly guarantees that no returned exercise has classify() === 'block'.
 *
 * @param {Object} params
 * @param {Object} params.targetExercise - Exercise to substitute
 * @param {Array} params.injuries - User active/recovering/resolved injuries
 * @param {Array} params.libraryExercises - Available exercises
 * @param {Array} [params.rules=[]] - Clinical rules
 * @param {Array} [params.availableEquipment=null] - Optional list of user's available equipment
 * @param {number} [params.maxResults=5] - Maximum substitutions to return
 * @returns {Array<Object>} Ranked substitutions with exercise, action, reasons, score
 */
export function rankSubstitutions({
  targetExercise,
  injuries = [],
  libraryExercises = [],
  rules = [],
  availableEquipment = null,
  maxResults = 5
}) {
  if (!targetExercise || !Array.isArray(libraryExercises)) {
    return [];
  }

  const results = [];

  for (const candidate of libraryExercises) {
    if (candidate.id === targetExercise.id) {
      continue;
    }

    // Equipment filter if user provided equipment list
    if (availableEquipment && Array.isArray(candidate.equipment)) {
      const hasRequiredEquip =
        candidate.equipment.length === 0 ||
        candidate.equipment.every((eq) => eq === 'bodyweight' || availableEquipment.includes(eq));
      if (!hasRequiredEquip) {
        continue;
      }
    }

    // Classification check: STRICTLY OMIT ANY BLOCKED OR REVIEW_REQUIRED EXERCISE
    const classification = classify(candidate, injuries, rules);
    if (classification.action === 'block' || classification.action === 'review_required') {
      continue;
    }

    // Scoring
    let score = 0;

    // Movement pattern match (highest similarity)
    if (
      candidate.movement_pattern &&
      candidate.movement_pattern === targetExercise.movement_pattern
    ) {
      score += 50;
    }

    // Primary muscle overlap
    const targetPrimary = new Set(targetExercise.primary_muscles || []);
    const candPrimary = candidate.primary_muscles || [];
    for (const m of candPrimary) {
      if (targetPrimary.has(m)) {
        score += 20;
      }
    }

    // Secondary muscle overlap
    const targetSecondary = new Set(targetExercise.secondary_muscles || []);
    for (const m of candPrimary) {
      if (targetSecondary.has(m)) {
        score += 10;
      }
    }

    // Action safety priority: prefer allow over modify over warn
    if (classification.action === 'allow') {
      score += 25;
    } else if (classification.action === 'modify') {
      score += 15;
    } else if (classification.action === 'warn') {
      score += 5;
    }

    // Equipment alignment with target
    if (Array.isArray(targetExercise.equipment) && Array.isArray(candidate.equipment)) {
      const candEquipSet = new Set(candidate.equipment);
      const overlap = targetExercise.equipment.filter((eq) => candEquipSet.has(eq));
      if (overlap.length > 0) {
        score += 10;
      }
    }

    // Place alignment
    if (Array.isArray(targetExercise.places) && Array.isArray(candidate.places)) {
      const candPlaceSet = new Set(candidate.places);
      const placeOverlap = targetExercise.places.filter((p) => candPlaceSet.has(p));
      if (placeOverlap.length > 0) {
        score += 5;
      }
    }

    results.push({
      exercise: candidate,
      action: classification.action,
      reasons: classification.reasons,
      modifyTo: classification.modifyTo,
      modifyNote: classification.modifyNote,
      score
    });
  }

  // Sort descending by score, then alphabetical by name for determinism
  results.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.exercise.name.localeCompare(b.exercise.name);
  });

  return results.slice(0, maxResults);
}
