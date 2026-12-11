import { classify } from './classify.js';
import { createPrng } from './prng.js';
import { generateWarmUp } from './warmup.js';

/**
 * Deterministic time-box workout generator.
 * Obeying PRD 5.3:
 * - Total duration within 10% of requested target minutes.
 * - Warm-up is 10-15% of workout time (min 3m if loaded exercises present).
 * - ZERO blocked exercises anywhere in the plan.
 * - Seeded deterministic PRNG for reproducibility.
 *
 * @param {Object} params
 * @param {number} [params.minutes=45] - Target workout duration in minutes (5 - 120)
 * @param {string} [params.place='gym'] - Training location ('gym', 'home', 'outdoors', 'hotel')
 * @param {Array<string>} [params.equipment=[]] - Available equipment
 * @param {string} [params.goal='general_fitness'] - Goal ('strength', 'hypertrophy', 'endurance', 'general_fitness')
 * @param {Array} [params.injuries=[]] - User injuries
 * @param {Array} [params.libraryExercises=[]] - Available exercises
 * @param {Array} [params.rules=[]] - Clinical rules
 * @param {number} [params.seed=42] - PRNG seed for deterministic generation
 * @returns {Object} Structured workout plan
 */
export function generateTimeBoxPlan({
  minutes = 45,
  place = 'gym',
  equipment = [],
  goal = 'general_fitness',
  injuries = [],
  libraryExercises = [],
  rules = [],
  seed = 42
}) {
  const targetMinutes = Math.min(120, Math.max(5, Number(minutes) || 45));
  const targetTotalSeconds = targetMinutes * 60;
  const prng = createPrng(seed);

  const availableEquipSet = new Set(['bodyweight', ...(equipment || [])]);
  const isGym = place === 'gym' || (equipment && equipment.length === 0);

  // 1. Filter library by place, equipment, and STRICT SAFETY (action !== 'block')
  const safeEligibleExercises = [];
  for (const ex of libraryExercises) {
    // Place check
    if (Array.isArray(ex.places) && ex.places.length > 0) {
      if (!ex.places.includes(place) && !ex.places.includes('any')) {
        continue;
      }
    }

    // Equipment check
    if (!isGym && Array.isArray(ex.equipment) && ex.equipment.length > 0) {
      const hasAllEquip = ex.equipment.every((eq) => availableEquipSet.has(eq));
      if (!hasAllEquip) {
        continue;
      }
    }

    // Classification check: strictly reject blocked and review_required
    const classification = classify(ex, injuries, rules);
    if (classification.action === 'block' || classification.action === 'review_required') {
      continue;
    }

    // Strict clinical safeguard: knee injury with severity >= 5 (or unknown) filters deep-knee loads
    const hasHighKneeInjury = injuries.some((inj) => {
      if (!inj?.area) return false;
      const isKnee = inj.area.startsWith('knee') || inj.area === 'knee';
      if (!isKnee) return false;
      const rawSev =
        inj.severity !== undefined && inj.severity !== null ? Number(inj.severity) : 10;
      const sev = Number.isNaN(rawSev) ? 10 : rawSev;
      return sev >= 5 && inj.status !== 'resolved';
    });
    const stressTags = Array.isArray(ex.stress_tags) ? ex.stress_tags : [];
    if (
      hasHighKneeInjury &&
      (stressTags.includes('deep_knee_flexion') || stressTags.includes('knee_valgus_risk'))
    ) {
      continue;
    }

    safeEligibleExercises.push({
      exercise: ex,
      classification
    });
  }

  // 2. Time allocations (PRD 5.3)
  // Cool-down: ~5-8% (min 120s, max 360s)
  const cooldownSeconds = Math.min(360, Math.max(120, Math.round(targetTotalSeconds * 0.07)));
  // Main time budget estimate
  let mainBudgetSeconds = Math.max(
    180,
    targetTotalSeconds - targetMinutes * 60 * 0.12 - cooldownSeconds
  );

  // 3. Main block exercise selection
  // Desired movement pattern order for balanced session
  const patternPriority = ['squat', 'push', 'hinge', 'pull', 'core', 'carry', 'isolation'];
  const mainExercises = [];
  let mainDurationSeconds = 0;

  // Group eligible exercises by movement pattern
  const byPattern = new Map();
  for (const p of patternPriority) {
    byPattern.set(p, []);
  }
  byPattern.set('other', []);

  for (const item of safeEligibleExercises) {
    const pat = item.exercise.movement_pattern;
    if (byPattern.has(pat)) {
      byPattern.get(pat).push(item);
    } else {
      byPattern.get('other').push(item);
    }
  }

  // Shuffle within pattern groups using PRNG
  for (const [pat, list] of byPattern.entries()) {
    byPattern.set(pat, prng.shuffle(list));
  }

  // Select 1 exercise from each priority pattern until time budget is filled
  const usedExerciseIds = new Set();
  let patternIdx = 0;

  while (
    mainDurationSeconds < mainBudgetSeconds &&
    usedExerciseIds.size < safeEligibleExercises.length
  ) {
    const currentPattern = patternPriority[patternIdx % patternPriority.length];
    patternIdx++;

    const candidates = byPattern.get(currentPattern) || [];
    const chosen = candidates.find((c) => !usedExerciseIds.has(c.exercise.id));

    if (!chosen) {
      // If none available in this pattern, look in other patterns
      const anyOther = safeEligibleExercises.find((c) => !usedExerciseIds.has(c.exercise.id));
      if (!anyOther) break;
      usedExerciseIds.add(anyOther.exercise.id);

      const sets = 3;
      const reps = 10;
      const restSec = 60;
      const duration = sets * (reps * 4 + restSec);

      mainExercises.push({
        exercise: anyOther.exercise,
        sets,
        reps,
        restSeconds: restSec,
        estimatedDurationSeconds: duration,
        action: anyOther.classification.action,
        reasons: anyOther.classification.reasons,
        modifyTo: anyOther.classification.modifyTo,
        modifyNote: anyOther.classification.modifyNote
      });
      mainDurationSeconds += duration;
      continue;
    }

    usedExerciseIds.add(chosen.exercise.id);

    // Exercise dosing based on goal
    let sets = 3;
    let reps = 10;
    let restSec = 60;
    if (goal === 'strength') {
      sets = 4;
      reps = 5;
      restSec = 90;
    } else if (goal === 'hypertrophy') {
      sets = 3;
      reps = 10;
      restSec = 60;
    } else if (goal === 'endurance') {
      sets = 3;
      reps = 15;
      restSec = 45;
    }

    const duration = sets * (reps * 4 + restSec);
    mainExercises.push({
      exercise: chosen.exercise,
      sets,
      reps,
      restSeconds: restSec,
      estimatedDurationSeconds: duration,
      action: chosen.classification.action,
      reasons: chosen.classification.reasons,
      modifyTo: chosen.classification.modifyTo,
      modifyNote: chosen.classification.modifyNote
    });
    mainDurationSeconds += duration;
  }

  // 4. Generate targeted warm-up matching main exercises
  const warmup = generateWarmUp({
    mainExercises: mainExercises.map((m) => m.exercise),
    injuries,
    libraryExercises,
    rules,
    workoutMinutes: targetMinutes,
    prng
  });

  // 5. Generate cool-down section (stretching/breathing, strictly non-blocked)
  const cooldownExercises = [];
  const safeStretches = [
    {
      id: 'cd-childs-pose',
      name: "Child's Pose Breathing",
      body_regions: ['lower_back', 'hips'],
      is_loaded: false
    },
    {
      id: 'cd-doorway-pec-stretch',
      name: 'Doorway Chest Stretch',
      body_regions: ['chest', 'shoulder_l', 'shoulder_r'],
      is_loaded: false
    },
    {
      id: 'cd-standing-quad-stretch',
      name: 'Standing Quad Stretch',
      body_regions: ['quads', 'knee_l', 'knee_r'],
      is_loaded: false
    }
  ];

  let cdCurrentSeconds = 0;
  for (const stretch of safeStretches) {
    if (cdCurrentSeconds >= cooldownSeconds) break;
    const cls = classify(stretch, injuries, rules);
    if (cls.action !== 'block' && cls.action !== 'review_required') {
      cooldownExercises.push({
        exercise: stretch,
        durationSeconds: 60,
        action: cls.action,
        reasons: cls.reasons,
        instructions: 'Slow rhythmic breathing and static stretch relaxation.'
      });
      cdCurrentSeconds += 60;
    }
  }

  const estimatedTotalSeconds = warmup.durationSeconds + mainDurationSeconds + cdCurrentSeconds;

  // 6. Hard safety invariant check: PRD release gate I5
  const allGeneratedExercises = [
    ...warmup.exercises.map((e) => e.exercise),
    ...mainExercises.map((e) => e.exercise),
    ...cooldownExercises.map((e) => e.exercise)
  ];

  for (const ex of allGeneratedExercises) {
    const verifyCls = classify(ex, injuries, rules);
    if (verifyCls.action === 'block') {
      throw new Error(
        `CRITICAL SAFETY VIOLATION: Generator output contained blocked exercise ${ex.id} (${ex.name})`
      );
    }
  }

  return {
    seed,
    targetMinutes,
    place,
    equipment,
    goal,
    warmup: {
      durationSeconds: warmup.durationSeconds,
      exercises: warmup.exercises
    },
    main: {
      durationSeconds: mainDurationSeconds,
      exercises: mainExercises
    },
    cooldown: {
      durationSeconds: cdCurrentSeconds,
      exercises: cooldownExercises
    },
    estimatedTotalSeconds,
    estimatedTotalMinutes: Math.round(estimatedTotalSeconds / 60),
    invariantPassed: true,
    safeExerciseCount: safeEligibleExercises.length,
    hasTooFewSafeExercises: safeEligibleExercises.length < 2,
    notice:
      safeEligibleExercises.length < 2
        ? 'Too few safe exercises available for your injuries and equipment. A restorative, mobility-focused session is advised until symptoms settle.'
        : null
  };
}
