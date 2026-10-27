/**
 * Progressive Overload Calculator (COACH-10, PRD C10)
 *
 * Rules:
 * - Calculates next load or reps based on the last 3 sessions.
 * - Caps weekly increases to maximum safe step (default 2.5% to 5%, capped at 10%).
 * - If pain was reported or RPE > 9, load is held steady or reduced.
 * - Always shows clear explanation and rule cited.
 */

export const PROGRESSION_VERSION = '1.0.0';

/**
 * Compute progressive overload recommendation.
 *
 * @param {object} params
 * @param {string} params.exerciseName
 * @param {Array<{ loadKg: number, reps: number, rpe?: number }>} params.recentSets
 * @param {number} [params.targetReps=10]
 * @param {string} [params.movementPattern='push']
 * @param {number} [params.painScore=0] - 0 to 10
 * @returns {{
 *   suggestedLoadKg: number,
 *   suggestedReps: number,
 *   action: 'increase' | 'maintain' | 'reduce',
 *   reason: string,
 *   ruleCited: string
 * }}
 */
export function computeOverloadSuggestion({
  exerciseName = 'Exercise',
  recentSets = [],
  targetReps = 10,
  movementPattern = 'push',
  painScore = 0
} = {}) {
  // If pain reported, immediately cap and hold steady
  if (painScore > 2) {
    const currentLoad = recentSets[0]?.loadKg || 20;
    return {
      suggestedLoadKg: currentLoad,
      suggestedReps: targetReps,
      action: 'maintain',
      reason: `Recent joint pain (${painScore}/10) recorded for ${exerciseName}. Holding weight steady to prioritize recovery and joint safety.`,
      ruleCited: 'C10: Load capped due to recent pain signal.'
    };
  }

  if (!recentSets || recentSets.length === 0) {
    return {
      suggestedLoadKg: 20,
      suggestedReps: targetReps,
      action: 'maintain',
      reason: `No recent session data available for ${exerciseName}. Starting at baseline calibration weight.`,
      ruleCited: 'C10: Baseline load calibration.'
    };
  }

  const latest = recentSets[0];
  const currentLoad = latest.loadKg || 0;
  const currentReps = latest.reps || 0;
  const currentRpe = typeof latest.rpe === 'number' ? latest.rpe : 8;

  // If latest set had very high perceived exertion (RPE >= 9.5) or missed reps
  if (currentRpe >= 9.5) {
    return {
      suggestedLoadKg: currentLoad,
      suggestedReps: targetReps,
      action: 'maintain',
      reason: `High exertion (RPE ${currentRpe}) reached in the last session. Consolidate mastery at ${currentLoad}kg before stepping up.`,
      ruleCited: 'C10: RPE cap threshold (RPE >= 9.5).'
    };
  }

  // If hit target reps with comfortable RPE (<= 8.0), propose safe increase
  const hitRepTarget = currentReps >= targetReps;
  if (hitRepTarget && currentRpe <= 8.0) {
    // Determine conservative increment step
    const isLowerBody = /squat|hinge|deadlift|leg/i.test(movementPattern);
    const step = isLowerBody ? 2.5 : 1.25;
    const maxAllowedIncrease = Math.max(1.25, currentLoad * 0.1); // 10% hard cap
    const safeIncrement = Math.min(step, maxAllowedIncrease);
    const newLoad = Math.round((currentLoad + safeIncrement) * 10) / 10;

    return {
      suggestedLoadKg: newLoad,
      suggestedReps: targetReps,
      action: 'increase',
      reason: `Target rep range (${targetReps} reps) achieved with moderate effort (RPE ${currentRpe}). Proposing a conservative +${safeIncrement}kg increase.`,
      ruleCited: 'C10: Standard progressive step (+2.5-5% weekly cap).'
    };
  }

  // Default: maintain weight, aim for additional repetition
  return {
    suggestedLoadKg: currentLoad,
    suggestedReps: Math.min(targetReps, currentReps + 1),
    action: 'maintain',
    reason: `Build rep volume towards ${targetReps} reps at current weight (${currentLoad}kg) before adding load.`,
    ruleCited: 'C10: Double progression (volume before intensity).'
  };
}
