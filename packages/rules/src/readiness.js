/**
 * Pure rules for evaluating daily readiness.
 * Zero I/O, deterministic.
 */

/**
 * Evaluates daily readiness metrics.
 *
 * @param {Object} input
 * @param {number} input.sleep - 1 to 5
 * @param {number} input.soreness - 1 (none) to 5 (severe)
 * @param {number} input.energy - 1 to 5
 * @returns {{ recommendation: 'heavier' | 'normal' | 'lighter', reason: string }}
 */
export function evaluateReadiness({ sleep, soreness, energy }) {
  if (typeof sleep !== 'number' || sleep < 1 || sleep > 5) {
    throw new Error('Sleep must be an integer between 1 and 5');
  }
  if (typeof soreness !== 'number' || soreness < 1 || soreness > 5) {
    throw new Error('Soreness must be an integer between 1 and 5');
  }
  if (typeof energy !== 'number' || energy < 1 || energy > 5) {
    throw new Error('Energy must be an integer between 1 and 5');
  }

  // Count poor markers
  const isPoorSleep = sleep <= 2;
  const isHighSoreness = soreness >= 4;
  const isLowEnergy = energy <= 2;

  const poorMarkersCount = (isPoorSleep ? 1 : 0) + (isHighSoreness ? 1 : 0) + (isLowEnergy ? 1 : 0);

  // If 2 or more answers are poor: propose a lighter session (PRD section 5)
  if (poorMarkersCount >= 2) {
    return {
      recommendation: 'lighter',
      reason: 'Two or more recovery markers are low. A deload or lighter session is advised.'
    };
  }

  // If sleep and energy are strong and soreness is low: heavier day
  if (sleep >= 4 && energy >= 4 && soreness <= 2) {
    return {
      recommendation: 'heavier',
      reason: 'Recovery and energy levels are high. Ready for progressive loading.'
    };
  }

  return {
    recommendation: 'normal',
    reason: 'Readiness is balanced. Proceed with your planned workout.'
  };
}
