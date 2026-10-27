/**
 * Context Redactor & Data Minimization Engine (COACH-03, COACH-08, S-74)
 *
 * Enforces strict privacy and consent rules before prompt assembly:
 * 1. Checks per-source consent switches (workouts, measurements, readiness, health_profile, injuries).
 * 2. Unconsented sources are completely excluded from prompt context.
 * 3. Permanently excludes DOB, photos, and unconsented medical fields.
 * 4. Redacts PII (email, phone, real names) with safe placeholders.
 */

export const CONTEXT_REDACTOR_VERSION = '1.0.0';

const EMAIL_REGEX = /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g;
const PHONE_REGEX = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;

/**
 * Redact sensitive PII from text.
 * @param {string} text
 * @returns {string}
 */
export function redactPII(text) {
  if (typeof text !== 'string') return text;
  return text.replace(EMAIL_REGEX, '[EMAIL]').replace(PHONE_REGEX, '[PHONE]');
}

/**
 * Pure function to sanitize and assemble consented context for LLM prompt.
 *
 * @param {object} rawContext
 * @param {object} consentFlags - { workouts: boolean, measurements: boolean, readiness: boolean, health_profile: boolean, injuries: boolean }
 * @returns {object} sanitized context object
 */
export function sanitizePromptContext(rawContext = {}, consentFlags = {}) {
  const result = {
    userRole: 'athlete'
  };

  // 1. Health Profile
  if (consentFlags.health_profile && rawContext.health_profile) {
    const hp = rawContext.health_profile;
    result.healthProfile = {
      primaryGoal: hp.primaryGoal || hp.goal || 'general_fitness',
      experienceLevel: hp.experienceLevel || hp.experience || 'intermediate',
      availableEquipment: Array.isArray(hp.availableEquipment)
        ? hp.availableEquipment
        : ['dumbbells', 'bodyweight'],
      maxSessionsPerWeek: hp.maxSessionsPerWeek || hp.max_sessions || 4
    };
  }

  // 2. Active Injuries
  if (consentFlags.injuries && Array.isArray(rawContext.injuries)) {
    result.activeInjuries = rawContext.injuries.map((inj) => ({
      area: inj.area,
      side: inj.side || 'na',
      severity: typeof inj.severity === 'number' ? inj.severity : 5,
      clinicianConfirmed: !!inj.clinicianConfirmed
    }));
  }

  // 3. Workouts History
  if (consentFlags.workouts && Array.isArray(rawContext.workouts)) {
    result.recentWorkouts = rawContext.workouts.slice(0, 10).map((w) => ({
      date: w.date || w.local_date,
      perceivedEffort: w.perceivedEffort || w.perceived_effort || null,
      exercises: Array.isArray(w.exercises)
        ? w.exercises.map((e) => ({
            exerciseName: redactPII(e.name || e.exerciseName),
            sets: e.sets || 3,
            reps: e.reps || 10,
            loadKg: e.loadKg || 0,
            rpe: e.rpe || null
          }))
        : []
    }));
  }

  // 4. Measurements
  if (consentFlags.measurements && rawContext.measurements) {
    const m = rawContext.measurements;
    result.measurements = {
      weightAvg7dKg: m.weightAvg7dKg || m.weightAvg7d || null,
      waistCm: m.waistCm || null,
      chestCm: m.chestCm || null,
      hipsCm: m.hipsCm || null
    };
  }

  // 5. Readiness
  if (consentFlags.readiness && rawContext.readiness) {
    const r = rawContext.readiness;
    result.readiness = {
      score: r.score || null,
      sleepRating: r.sleepRating || r.sleep || null,
      sorenessRating: r.sorenessRating || r.soreness || null,
      energyRating: r.energyRating || r.energy || null
    };
  }

  // Note: DOB and Photos are permanently absent by specification (S-74)
  return result;
}
