export const ACTION_PREF = {
  block: 5,
  review_required: 4,
  modify: 3,
  warn: 2,
  allow: 1
};

export const PREVENTION_WINDOW_DAYS = 56; // 8 weeks (PRD 5.1)
export const PREVENTION_WINDOW_MS = PREVENTION_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/**
 * Maps a numeric severity (0-10) to a severity band ('mild', 'moderate', 'high').
 * Unknown or undefined severity is conservatively treated as 'high' (PRD 5.1).
 */
export function getSeverityBand(severity) {
  if (severity === null || severity === undefined) {
    return 'high';
  }
  const sev = Number(severity);
  if (Number.isNaN(sev) || sev >= 7) {
    return 'high';
  }
  if (sev >= 4) {
    return 'moderate';
  }
  return 'mild';
}

/**
 * Returns the most restrictive of two actions (block > modify > warn > allow).
 */
export function mostRestrictiveAction(a, b) {
  const scoreA = ACTION_PREF[a] || 1;
  const scoreB = ACTION_PREF[b] || 1;
  return scoreA >= scoreB ? a : b;
}

/**
 * Checks whether an exercise region matches an injury area and side.
 */
export function doesRegionOverlap(injuryArea, injurySide = 'na', exerciseRegion) {
  if (!injuryArea || !exerciseRegion) return false;

  // Direct match
  if (injuryArea === exerciseRegion) return true;

  // Bilateral region base matching (e.g. injury on 'knee_l', exercise loads 'knee_r')
  const injuryBase = injuryArea.replace(/_[lr]$/, '');
  const exerciseBase = exerciseRegion.replace(/_[lr]$/, '');

  if (injuryBase === exerciseBase) {
    // If side is 'na' or 'both', it matches any side of the joint
    if (injurySide === 'both' || injurySide === 'na') {
      return true;
    }
    // If injury is specified on a side, match that specific side
    if (injuryArea.endsWith('_l') || injurySide === 'left') {
      return exerciseRegion.endsWith('_l');
    }
    if (injuryArea.endsWith('_r') || injurySide === 'right') {
      return exerciseRegion.endsWith('_r');
    }
  }

  return false;
}

/**
 * Checks if a resolved injury is still within the 8-week (56 days) prevention window.
 */
export function isWithinPreventionWindow(resolvedOn, now = new Date()) {
  if (!resolvedOn) return false;
  const resolvedDate = new Date(resolvedOn);
  const nowDate = new Date(now);
  const diffMs = nowDate.getTime() - resolvedDate.getTime();
  return diffMs >= 0 && diffMs <= PREVENTION_WINDOW_MS;
}

/**
 * Classifies an exercise against user injuries according to PRD 5.1:
 *
 * classify(E, I[]):
 *   result = allow
 *   for each injury i in I:
 *     check overlap & prevention window
 *     evaluate rules or apply conservative defaults
 *   return result with reasons
 */
export function classify(exercise, injuries = [], rules = [], options = {}) {
  const now = options.now ? new Date(options.now) : new Date();

  let finalAction = 'allow';
  const reasons = [];
  let modifyTo = null;
  let modifyNote = null;

  if (!exercise) {
    return { action: 'allow', reasons: [], modifyTo: null, modifyNote: null };
  }

  // Extract exercise tags and regions
  const exerciseRegions = Array.isArray(exercise.body_regions)
    ? exercise.body_regions.map((r) => (typeof r === 'string' ? r : r.region)).filter(Boolean)
    : [];

  const exerciseStressTags = Array.isArray(exercise.stress_tags)
    ? exercise.stress_tags.filter(Boolean)
    : [];

  for (const injury of injuries) {
    if (!injury || !injury.area) continue;

    const status = injury.status || 'active';
    const isResolved = status === 'resolved';

    // Skip resolved injuries outside prevention window
    if (isResolved && !isWithinPreventionWindow(injury.resolved_on, now)) {
      continue;
    }

    // Check if exercise intersects injury region
    const hasRegionOverlap = exerciseRegions.some((reg) =>
      doesRegionOverlap(injury.area, injury.side, reg)
    );

    // Check matching rules from rules table
    const severityBand = getSeverityBand(injury.severity);
    // Severity band threshold match: rule applies if current injury severity meets or exceeds rule severity band
    const BAND_LEVEL = { mild: 1, moderate: 2, high: 3 };
    const currentBandLevel = BAND_LEVEL[severityBand] || 3;

    const matchingRules = rules.filter((rule) => {
      // Must match injury area
      if (rule.injury_area !== injury.area) return false;

      // Severity band match: rule applies if injury is at or above rule's band threshold
      if (rule.severity_band) {
        const ruleBandLevel = BAND_LEVEL[rule.severity_band] || 1;
        if (currentBandLevel < ruleBandLevel) return false;
      }

      // Clinician confirmation requirement
      if (rule.requires_confirmed && !injury.clinician_confirmed) return false;

      // If resolved, only rules flagged applies_when_resolved apply
      if (isResolved && !rule.applies_when_resolved) return false;

      // Match region or stress tag or specific exercise
      const matchesRegion = rule.match_region && exerciseRegions.includes(rule.match_region);
      const matchesStress =
        rule.match_stress_tag && exerciseStressTags.includes(rule.match_stress_tag);
      const matchesExercise = rule.match_exercise_id && rule.match_exercise_id === exercise.id;

      return matchesRegion || matchesStress || matchesExercise;
    });

    const rawSev =
      injury.severity !== undefined && injury.severity !== null ? Number(injury.severity) : 10;
    const effectiveSev = Number.isNaN(rawSev) ? 10 : rawSev;

    if (matchingRules.length > 0) {
      // Find most restrictive rule
      for (const rule of matchingRules) {
        const action = rule.action;
        finalAction = mostRestrictiveAction(finalAction, action);

        if (rule.reason_user) {
          reasons.push(rule.reason_user);
        }

        if (action === 'modify') {
          if (rule.modify_to_exercise_id) {
            modifyTo = rule.modify_to_exercise_id;
          }
          if (rule.modify_note) {
            modifyNote = rule.modify_note;
          }
        }
      }
    } else {
      // Conservative default (PRD 5.1):
      // If status == active, severity >= 4, and region overlaps -> warn
      if (status === 'active' && effectiveSev >= 4 && hasRegionOverlap) {
        finalAction = mostRestrictiveAction(finalAction, 'warn');
        reasons.push(
          `Active ${injury.area.replace('_', ' ')} injury (severity ${effectiveSev}/10) loads this region`
        );
      }
    }
  }

  // Deduplicate reasons
  const uniqueReasons = Array.from(new Set(reasons));

  return {
    action: finalAction,
    reasons: uniqueReasons,
    modifyTo,
    modifyNote
  };
}
