// Pure rehab criteria evaluator & phase transitions (zero I/O, deterministic)

export const REHAB_PHASES_ORDER = ['phase_1', 'phase_2', 'phase_3', 'return', 'completed'];
export const ALL_REHAB_STATES = [
  'not_started',
  'phase_1',
  'phase_2',
  'phase_3',
  'return',
  'completed',
  'paused',
  'needs_review'
];

/**
 * Gets the next phase in progression
 * @param {string} currentPhase - e.g. 'not_started', 'phase_1'
 * @returns {string} next phase
 */
export function getNextPhase(currentPhase) {
  if (currentPhase === 'not_started') return 'phase_1';
  const idx = REHAB_PHASES_ORDER.indexOf(currentPhase);
  if (idx === -1 || idx >= REHAB_PHASES_ORDER.length - 1) {
    return currentPhase;
  }
  return REHAB_PHASES_ORDER[idx + 1];
}

/**
 * Gets the previous phase in step-back
 * @param {string} currentPhase - e.g. 'phase_2', 'return'
 * @returns {string} previous phase (stays at phase_1 if already at phase_1 or not_started)
 */
export function getPreviousPhase(currentPhase) {
  if (currentPhase === 'not_started' || currentPhase === 'phase_1') {
    return 'phase_1';
  }
  if (currentPhase === 'return') {
    return 'phase_3';
  }
  const idx = REHAB_PHASES_ORDER.indexOf(currentPhase);
  if (idx <= 1) {
    return 'phase_1';
  }
  return REHAB_PHASES_ORDER[idx - 1];
}

/**
 * Evaluates graduation criteria for a phase.
 * Criteria types (docs/SAFETY_RULES.md):
 * - pain_max
 * - sessions_completed
 * - days_in_phase_min
 * - rom_self_report
 * - strength_test_self_report
 *
 * @param {Object} params
 * @param {Array<Object>} params.criteria - list of { type, value, label }
 * @param {Array<Object>} params.logs - session logs for current phase, sorted newest first
 * @param {string|Date} [params.phaseStartedOn] - when current phase started
 * @param {string|Date} [params.currentDate] - current date for day evaluation
 * @param {Object} [params.userAnswers] - user self-report answers { rom_self_report, strength_test_self_report }
 * @returns {{ eligible: boolean, criteriaStatus: Array<{ type: string, label: string, required: any, current: any, met: boolean }> }}
 */
export function evaluateGraduationCriteria({
  criteria = [],
  logs = [],
  phaseStartedOn = null,
  currentDate = new Date(),
  userAnswers = {}
}) {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    return { eligible: true, criteriaStatus: [] };
  }

  const today = currentDate instanceof Date ? currentDate : new Date(currentDate);
  const startDate = phaseStartedOn
    ? new Date(phaseStartedOn)
    : logs.length > 0
      ? new Date(logs[logs.length - 1].on_date)
      : today;
  const diffDays = Math.max(
    0,
    Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
  );

  const validLogs = logs.filter((l) => l && typeof l === 'object');
  const completedSessions = validLogs.filter((l) =>
    Array.isArray(l.completed_items) ? l.completed_items.some((i) => i.done) : true
  ).length;
  const latestLog = validLogs.length > 0 ? validLogs[0] : null;

  let allMet = true;
  const criteriaStatus = criteria.map((crit) => {
    const type = crit.type;
    const requiredVal = crit.value;
    let met = false;
    let current = null;
    let defaultLabel = '';

    switch (type) {
      case 'pain_max': {
        const maxAllowed = Number(requiredVal ?? 0);
        defaultLabel = `Pain rating <= ${maxAllowed}/10`;
        if (latestLog && latestLog.pain_after != null) {
          current = Number(latestLog.pain_after);
          met = current <= maxAllowed;
        } else {
          current = null;
          met = false;
        }
        break;
      }

      case 'sessions_completed': {
        const requiredSessions = Number(requiredVal ?? 1);
        defaultLabel = `Complete ${requiredSessions} rehab sessions`;
        current = completedSessions;
        met = current >= requiredSessions;
        break;
      }

      case 'days_in_phase_min': {
        const requiredDays = Number(requiredVal ?? 1);
        defaultLabel = `Minimum ${requiredDays} days in phase`;
        current = diffDays;
        met = current >= requiredDays;
        break;
      }

      case 'rom_self_report': {
        defaultLabel = 'Full pain-free range of motion';
        const answered = Boolean(
          userAnswers?.rom_self_report || userAnswers?.romReport || userAnswers?.rom_achieved
        );
        current = answered;
        met = answered === true;
        break;
      }

      case 'strength_test_self_report': {
        defaultLabel = 'Baseline strength test passed without compensation';
        const answered = Boolean(
          userAnswers?.strength_test_self_report ||
          userAnswers?.strengthReport ||
          userAnswers?.strength_achieved
        );
        current = answered;
        met = answered === true;
        break;
      }

      default: {
        defaultLabel = crit.label || type;
        met = true;
        current = true;
      }
    }

    if (!met) {
      allMet = false;
    }

    return {
      type,
      label: crit.label || defaultLabel,
      required: requiredVal ?? null,
      current,
      met
    };
  });

  return {
    eligible: allMet,
    criteriaStatus
  };
}

/**
 * Checks if pain warrants stepping back a phase.
 * Algorithm 5.2: "Step back: pain above the phase stop_threshold in 2 consecutive rehab
 * or workout sessions... -> previous phase (or stay if phase_1)"
 * REHAB-08: "Worsening pain over 2 consecutive sessions lowers load or steps back phase."
 *
 * @param {Object} params
 * @param {Array<Object>} params.logs - logs sorted newest first
 * @param {Object} [params.stopThreshold] - phase stop threshold e.g. { pain_max: 3 }
 * @returns {{ shouldStepBack: boolean, reason: string | null }}
 */
export function checkPainStepBack({ logs = [], stopThreshold = {} }) {
  if (!Array.isArray(logs) || logs.length < 2) {
    return { shouldStepBack: false, reason: null };
  }

  const maxThreshold = Number(stopThreshold?.pain_max ?? 3);
  const log0 = logs[0];
  const log1 = logs[1];

  const p0 = log0?.pain_after != null ? Number(log0.pain_after) : null;
  const p1 = log1?.pain_after != null ? Number(log1.pain_after) : null;

  if (p0 == null || p1 == null) {
    return { shouldStepBack: false, reason: null };
  }

  // Both consecutive sessions exceeded stop threshold (Algorithm 5.2, REHAB-08)
  if (p0 > maxThreshold && p1 > maxThreshold) {
    const isEscalating = p0 > p1;
    return {
      shouldStepBack: true,
      reason: isEscalating
        ? `Pain escalated from ${p1}/10 to ${p0}/10 across 2 consecutive sessions above safe threshold (${maxThreshold}/10)`
        : `Pain exceeded threshold (${maxThreshold}/10) in 2 consecutive sessions (${p1}/10 then ${p0}/10)`
    };
  }

  return { shouldStepBack: false, reason: null };
}
