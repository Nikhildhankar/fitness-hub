/**
 * Calculate estimated 1-Rep Max using the Epley formula: w * (1 + r / 30).
 */
export function calculate1RM(weightKg, reps) {
  const w = parseFloat(weightKg);
  const r = parseInt(reps, 10);
  if (isNaN(w) || isNaN(r) || w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 100) / 100;
  return Math.round(w * (1 + r / 30) * 100) / 100;
}

/**
 * Calculate set volume: weight * reps.
 */
export function calculateVolume(weightKg, reps) {
  const w = parseFloat(weightKg);
  const r = parseInt(reps, 10);
  if (isNaN(w) || isNaN(r) || w <= 0 || r <= 0) return 0;
  return Math.round(w * r * 100) / 100;
}

/**
 * Detect new personal records by comparing sets against historical bests.
 */
export function detectNewRecords({
  historicalRecords = {},
  sets = [],
  exerciseId,
  date = new Date().toISOString().split('T')[0],
}) {
  const newRecords = [];

  const initialWeight = historicalRecords.maxWeightKg || 0;
  const initialReps = historicalRecords.maxReps || 0;
  const initial1RM = historicalRecords.estimated1RM || 0;
  const initialVolume = historicalRecords.maxVolume || 0;

  let sessionBestWeight = 0;
  let sessionBestReps = 0;
  let sessionBest1RM = 0;
  let sessionBestVolume = 0;

  for (const set of sets) {
    if (set.isWarmup || set.deleted_at) continue;

    const w = parseFloat(set.weightKg || set.weight_kg || 0);
    const r = parseInt(set.reps || 0, 10);

    if (w > sessionBestWeight) sessionBestWeight = w;
    if (r > sessionBestReps) sessionBestReps = r;

    const est1RM = calculate1RM(w, r);
    if (est1RM > sessionBest1RM) sessionBest1RM = est1RM;

    const vol = calculateVolume(w, r);
    if (vol > sessionBestVolume) sessionBestVolume = vol;
  }

  if (sessionBestWeight > initialWeight) {
    newRecords.push({
      type: 'max_weight',
      value: sessionBestWeight,
      previousValue: initialWeight,
      exerciseId,
      date,
    });
  }

  if (sessionBestReps > initialReps) {
    newRecords.push({
      type: 'max_reps',
      value: sessionBestReps,
      previousValue: initialReps,
      exerciseId,
      date,
    });
  }

  if (sessionBest1RM > initial1RM) {
    newRecords.push({
      type: 'estimated_1rm',
      value: sessionBest1RM,
      previousValue: initial1RM,
      exerciseId,
      date,
    });
  }

  if (sessionBestVolume > initialVolume) {
    newRecords.push({
      type: 'max_volume',
      value: sessionBestVolume,
      previousValue: initialVolume,
      exerciseId,
      date,
    });
  }

  return {
    newRecords,
    updatedRecords: {
      maxWeightKg: Math.max(initialWeight, sessionBestWeight),
      maxReps: Math.max(initialReps, sessionBestReps),
      estimated1RM: Math.max(initial1RM, sessionBest1RM),
      maxVolume: Math.max(initialVolume, sessionBestVolume),
    },
  };
}
