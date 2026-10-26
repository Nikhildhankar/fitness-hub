/**
 * Calculate barbell plate breakdown per side.
 */
export function calculatePlates({
  targetWeightKg,
  barWeightKg = 20,
  availablePlates = [25, 20, 15, 10, 5, 2.5, 1.25],
}) {
  const target = parseFloat(targetWeightKg);
  const bar = parseFloat(barWeightKg);

  if (isNaN(target) || target <= bar) {
    return {
      perSide: [],
      totalWeightKg: bar,
      barWeightKg: bar,
      remainderKg: target > 0 ? Math.max(0, target - bar) : 0,
    };
  }

  const weightPerSide = (target - bar) / 2;
  const platesSorted = [...availablePlates].sort((a, b) => b - a);
  let remainingSideWeight = weightPerSide;
  const perSide = [];

  for (const plate of platesSorted) {
    if (remainingSideWeight <= 0) break;
    const count = Math.floor(remainingSideWeight / plate);
    if (count > 0) {
      perSide.push({ plate, count });
      remainingSideWeight = Math.round((remainingSideWeight - count * plate) * 1000) / 1000;
    }
  }

  const remainder = Math.round(remainingSideWeight * 2 * 100) / 100;
  const loadedWeight = Math.round((target - remainder) * 100) / 100;

  return {
    perSide,
    totalWeightKg: loadedWeight,
    barWeightKg: bar,
    remainderKg: remainder,
  };
}
