/**
 * Central Feature and Safety Flags Service (PRD Section 3, Phase B).
 * Controls system capabilities, experimental modules, and safety gates.
 *
 * Defaults:
 * - ai_coach: false (disabled by default in this release)
 * - daily_weight: false (weekly check-in model only)
 * - body_map: false (list-based injury selector)
 * - red_flag: true (inviolable medical escalation)
 * - pain_stop: true (inviolable real-time symptom stop)
 * - flare_up: true (inviolable regression state machine)
 */

let runtimeFlags = {
  ai_coach: false,
  daily_weight: false,
  body_map: false,
  red_flag: true,
  pain_stop: true,
  flare_up: true
};

/**
 * Returns a copy of the current system flags.
 */
export function getSystemFlags() {
  return { ...runtimeFlags };
}

/**
 * Checks whether a specific feature flag is currently active.
 *
 * @param {string} flagName
 * @returns {boolean}
 */
export function isFlagEnabled(flagName) {
  return Boolean(runtimeFlags[flagName]);
}

/**
 * Updates a runtime feature flag (used by admin and testing).
 *
 * @param {string} flagName
 * @param {boolean} value
 */
export function setSystemFlag(flagName, value) {
  runtimeFlags[flagName] = Boolean(value);
}

/**
 * Resets all flags to default state.
 */
export function resetSystemFlags() {
  runtimeFlags = {
    ai_coach: false,
    daily_weight: false,
    body_map: false,
    red_flag: true,
    pain_stop: true,
    flare_up: true
  };
}
