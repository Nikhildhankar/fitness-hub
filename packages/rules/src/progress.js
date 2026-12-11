/**
 * Pure rules for calculating objective progress summary ("Is it working?").
 * Zero I/O, deterministic.
 */

/**
 * Computes objective progress metrics and statements.
 * Respects mindsetMode by concealing weight and measurement numbers.
 *
 * @param {Object} params
 * @param {Array<Object>} params.checkIns - Array of check-in objects sorted ascending by weekStart
 * @param {Array<Object>} params.sessions - Array of completed workout session records
 * @param {boolean} [params.mindsetMode=false] - Whether healthy-mindset mode is active
 * @param {number} [params.weeks=8] - Target window in weeks
 * @returns {Object} ProgressSummary object conforming to OpenAPI schema
 */
export function computeProgressSummary({
  checkIns = [],
  sessions = [],
  mindsetMode = false,
  weeks = 8
}) {
  // Sort check-ins ascending
  const sortedCheckIns = [...checkIns].sort(
    (a, b) => new Date(a.weekStart) - new Date(b.weekStart)
  );

  // Determine if data is sufficient (at least 2 check-ins or 3 completed sessions)
  const dataSufficient = sortedCheckIns.length >= 2 || sessions.length >= 3;

  const statements = [];

  // 1. Weight 7-day average trend
  let weightAvg7d = [];
  if (!mindsetMode) {
    weightAvg7d = sortedCheckIns
      .filter((c) => typeof c.weightKg === 'number' && !isNaN(c.weightKg))
      .map((c) => ({
        date: c.weekStart,
        kg: Math.round(c.weightKg * 10) / 10
      }));

    if (weightAvg7d.length >= 2) {
      const first = weightAvg7d[0].kg;
      const last = weightAvg7d[weightAvg7d.length - 1].kg;
      const diff = Math.round((last - first) * 10) / 10;
      if (Math.abs(diff) < 0.2) {
        statements.push('7-day average weight has remained stable.');
      } else if (diff > 0) {
        statements.push(`7-day average weight increased by ${diff} kg.`);
      } else {
        statements.push(`7-day average weight decreased by ${Math.abs(diff)} kg.`);
      }
    }
  }

  // 2. Measurements
  let measurements = {
    waist: [],
    chest: [],
    hip: [],
    arm: [],
    thigh: []
  };

  if (!mindsetMode) {
    for (const c of sortedCheckIns) {
      if (c.measurements && typeof c.measurements === 'object') {
        const m = c.measurements;
        if (typeof m.waistCm === 'number')
          measurements.waist.push({ date: c.weekStart, cm: m.waistCm });
        if (typeof m.chestCm === 'number')
          measurements.chest.push({ date: c.weekStart, cm: m.chestCm });
        if (typeof m.hipCm === 'number') measurements.hip.push({ date: c.weekStart, cm: m.hipCm });
        if (typeof m.armCm === 'number') measurements.arm.push({ date: c.weekStart, cm: m.armCm });
        if (typeof m.thighCm === 'number')
          measurements.thigh.push({ date: c.weekStart, cm: m.thighCm });
      }
    }
  } else {
    measurements = {};
  }

  // 3. Pain trend
  const painTrend = sortedCheckIns
    .filter((c) => typeof c.pain === 'number')
    .map((c) => ({
      date: c.weekStart,
      pain: c.pain
    }));

  if (painTrend.length >= 2) {
    const firstPain = painTrend[0].pain;
    const lastPain = painTrend[painTrend.length - 1].pain;
    if (lastPain < firstPain) {
      statements.push(`Reported pain level decreased from ${firstPain}/10 to ${lastPain}/10.`);
    } else if (lastPain > firstPain) {
      statements.push(`Reported pain level increased from ${firstPain}/10 to ${lastPain}/10.`);
    } else {
      statements.push(`Reported pain level has held steady at ${lastPain}/10.`);
    }
  }

  // 4. Consistency
  const consistency = {
    weeks: Math.min(weeks, 8),
    targetPerWeek: 3,
    sessionsCompleted: sessions.length,
    consistencyScore: Math.min(100, Math.round((sessions.length / (Math.max(1, weeks) * 3)) * 100))
  };

  if (sessions.length > 0) {
    statements.push(`Completed ${sessions.length} workout sessions over the period.`);
  }

  if (!dataSufficient) {
    statements.push('More check-in and training data is needed to identify longer-term trends.');
  }

  if (mindsetMode) {
    statements.push(
      'Mindset mode active: body scale and circumference metrics are hidden in favor of consistency and pain metrics.'
    );
  }

  return {
    dataSufficient,
    weightAvg7d,
    measurements,
    strength: [],
    consistency,
    painTrend,
    statements
  };
}
