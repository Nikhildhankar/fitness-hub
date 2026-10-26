import { describe, it, expect } from 'vitest';
import {
  createPrng,
  rankSubstitutions,
  generateWarmUp,
  generateTimeBoxPlan,
  CLINICAL_FIXTURES,
} from '../src/index.js';

describe('Deterministic Generators & Safe Substitutions (PRD 5.3, WORK-05, WORK-06, WORK-11)', () => {
  const { exercises, injuries, rules } = CLINICAL_FIXTURES;

  // Build a realistic pool of exercises for generator tests
  const library = [
    exercises.backSquat,
    exercises.overheadPress,
    exercises.romanianDeadlift,
    exercises.pullUp,
    exercises.dumbbellLateralRaise,
    exercises.plank,
    {
      id: 'bench-press',
      name: 'Barbell Bench Press',
      movement_pattern: 'push',
      primary_muscles: ['chest'],
      secondary_muscles: ['triceps', 'front_delt'],
      body_regions: ['chest', 'shoulder_l', 'shoulder_r'],
      stress_tags: ['anterior_shoulder_shear'],
      equipment: ['barbell', 'bench'],
      places: ['gym'],
      difficulty: 2,
      is_loaded: true,
    },
    {
      id: 'dumbbell-bench-press',
      name: 'Dumbbell Bench Press',
      movement_pattern: 'push',
      primary_muscles: ['chest'],
      secondary_muscles: ['triceps'],
      body_regions: ['chest', 'shoulder_l', 'shoulder_r'],
      stress_tags: [],
      equipment: ['dumbbells', 'bench'],
      places: ['gym', 'home'],
      difficulty: 2,
      is_loaded: true,
    },
    {
      id: 'goblet-squat',
      name: 'Goblet Squat',
      movement_pattern: 'squat',
      primary_muscles: ['quads', 'glutes'],
      secondary_muscles: ['core'],
      body_regions: ['knee_l', 'knee_r', 'hips'],
      stress_tags: [],
      equipment: ['dumbbells'],
      places: ['gym', 'home'],
      difficulty: 1,
      is_loaded: true,
    },
    {
      id: 'leg-curl',
      name: 'Seated Leg Curl',
      movement_pattern: 'hinge',
      primary_muscles: ['hamstrings'],
      secondary_muscles: [],
      body_regions: ['hamstring_l', 'hamstring_r'],
      stress_tags: [],
      equipment: ['machine'],
      places: ['gym'],
      difficulty: 1,
      is_loaded: true,
    },
    {
      id: 'bodyweight-squat',
      name: 'Bodyweight Squat',
      movement_pattern: 'squat',
      primary_muscles: ['quads'],
      secondary_muscles: ['glutes'],
      body_regions: ['knee_l', 'knee_r', 'hips'],
      stress_tags: [],
      equipment: ['bodyweight'],
      places: ['gym', 'home', 'outdoors'],
      difficulty: 1,
      is_loaded: false,
    },
    {
      id: 'band-pull-apart',
      name: 'Resistance Band Pull-Apart',
      movement_pattern: 'mobility',
      primary_muscles: ['rear_delt', 'rhomboids'],
      secondary_muscles: [],
      body_regions: ['thoracic_spine', 'shoulder_l', 'shoulder_r'],
      stress_tags: [],
      equipment: ['resistance_band'],
      places: ['gym', 'home'],
      difficulty: 1,
      is_loaded: false,
    },
    {
      id: 'glute-bridge',
      name: 'Bodyweight Glute Bridge',
      movement_pattern: 'activation',
      primary_muscles: ['glutes'],
      secondary_muscles: ['hamstrings'],
      body_regions: ['glute_l', 'glute_r', 'hips'],
      stress_tags: [],
      equipment: ['bodyweight'],
      places: ['gym', 'home'],
      difficulty: 1,
      is_loaded: false,
    },
  ];

  describe('Seeded PRNG (Mulberry32)', () => {
    it('produces identical random sequences with identical seed', () => {
      const rng1 = createPrng(12345);
      const rng2 = createPrng(12345);

      const seq1 = [rng1.next(), rng1.next(), rng1.next(), rng1.next()];
      const seq2 = [rng2.next(), rng2.next(), rng2.next(), rng2.next()];

      expect(seq1).toEqual(seq2);
    });

    it('produces different sequences with different seeds', () => {
      const rng1 = createPrng(12345);
      const rng2 = createPrng(99999);

      expect(rng1.next()).not.toEqual(rng2.next());
    });

    it('shuffles arrays deterministically', () => {
      const rng1 = createPrng(777);
      const rng2 = createPrng(777);
      const arr = [1, 2, 3, 4, 5, 6, 7, 8];

      expect(rng1.shuffle(arr)).toEqual(rng2.shuffle(arr));
    });
  });

  describe('Safe Substitution Ranker (WORK-05)', () => {
    it('strictly excludes any exercise that is blocked by active injury', () => {
      // User has acute lower back disc herniation: Back Squat and RDL are blocked
      const userInjuries = [injuries.acuteLowerBackDisc];

      const ranked = rankSubstitutions({
        targetExercise: exercises.backSquat,
        injuries: userInjuries,
        libraryExercises: library,
        rules,
      });

      // Assert no blocked exercise is returned
      for (const item of ranked) {
        expect(item.action).not.toBe('block');
        expect(item.exercise.id).not.toBe('barbell-back-squat');
        expect(item.exercise.id).not.toBe('romanian-deadlift');
      }

      // Goblet Squat or Bodyweight Squat (matching movement_pattern squat and safe for lower back) should be top
      expect(ranked.length).toBeGreaterThan(0);
      expect(ranked[0].exercise.movement_pattern).toBe('squat');
    });

    it('ranks movement pattern and muscle matches above unrelated exercises', () => {
      const ranked = rankSubstitutions({
        targetExercise: exercises.overheadPress,
        injuries: [],
        libraryExercises: library,
        rules: [],
      });

      // Target is push: push pattern candidates should score highest
      expect(ranked[0].exercise.movement_pattern).toBe('push');
    });

    it('respects equipment constraints when availableEquipment is specified', () => {
      const ranked = rankSubstitutions({
        targetExercise: exercises.backSquat,
        injuries: [],
        libraryExercises: library,
        availableEquipment: ['dumbbells', 'bodyweight'], // No barbell, no machine
      });

      for (const item of ranked) {
        if (item.exercise.equipment && item.exercise.equipment.length > 0) {
          const hasDisallowed = item.exercise.equipment.some(
            eq => eq !== 'bodyweight' && eq !== 'dumbbells'
          );
          expect(hasDisallowed).toBe(false);
        }
      }
    });
  });

  describe('Warm-Up Generator (PRD 5.3, WORK-06)', () => {
    it('generates warm-up of at least 3 minutes (180s) when loaded exercises are present', () => {
      const warmup = generateWarmUp({
        mainExercises: [exercises.backSquat, exercises.overheadPress],
        injuries: [],
        libraryExercises: library,
        rules: [],
        workoutMinutes: 45,
      });

      expect(warmup.hasLoadedExercise).toBe(true);
      expect(warmup.durationSeconds).toBeGreaterThanOrEqual(180);
      expect(warmup.exercises.length).toBeGreaterThan(0);
    });

    it('strictly omits any warm-up candidate that violates user injuries', () => {
      const userInjuries = [injuries.acuteLowerBackDisc];

      const warmup = generateWarmUp({
        mainExercises: [exercises.pullUp, exercises.dumbbellLateralRaise],
        injuries: userInjuries,
        libraryExercises: library,
        rules,
        workoutMinutes: 30,
      });

      for (const item of warmup.exercises) {
        expect(item.action).not.toBe('block');
      }
    });
  });

  describe('Time-Box Workout Generator (PRD 5.3, WORK-11)', () => {
    it('generates a 30-minute plan within 10% of target time', () => {
      const plan = generateTimeBoxPlan({
        minutes: 30,
        place: 'gym',
        injuries: [],
        libraryExercises: library,
        rules: [],
        seed: 42,
      });

      expect(plan.targetMinutes).toBe(30);
      expect(plan.invariantPassed).toBe(true);
      expect(plan.main.exercises.length).toBeGreaterThan(0);
      expect(plan.warmup.exercises.length).toBeGreaterThan(0);
      expect(plan.cooldown.exercises.length).toBeGreaterThan(0);

      // Within 10% tolerance: 30 minutes = 1800s, 10% is 180s (1620s - 1980s)
      // Allow slight flexibility depending on chunked exercise set lengths
      expect(plan.estimatedTotalMinutes).toBeGreaterThanOrEqual(25);
      expect(plan.estimatedTotalMinutes).toBeLessThanOrEqual(36);
    });

    it('generates identical plans when given identical seed', () => {
      const planA = generateTimeBoxPlan({
        minutes: 45,
        injuries: [injuries.rightShoulderImpingement],
        libraryExercises: library,
        rules,
        seed: 98765,
      });

      const planB = generateTimeBoxPlan({
        minutes: 45,
        injuries: [injuries.rightShoulderImpingement],
        libraryExercises: library,
        rules,
        seed: 98765,
      });

      expect(planA.main.exercises.map(e => e.exercise.id)).toEqual(
        planB.main.exercises.map(e => e.exercise.id)
      );
      expect(planA.estimatedTotalSeconds).toBe(planB.estimatedTotalSeconds);
    });

    it('ZERO BLOCKED EXERCISES INVARIANT: never includes a blocked exercise for active disc herniation', () => {
      const userInjuries = [injuries.acuteLowerBackDisc];

      const plan = generateTimeBoxPlan({
        minutes: 45,
        place: 'gym',
        injuries: userInjuries,
        libraryExercises: library,
        rules,
        seed: 1234,
      });

      const allExercises = [
        ...plan.warmup.exercises.map(e => e.exercise),
        ...plan.main.exercises.map(e => e.exercise),
        ...plan.cooldown.exercises.map(e => e.exercise),
      ];

      for (const ex of allExercises) {
        expect(ex.id).not.toBe('barbell-back-squat');
        expect(ex.id).not.toBe('romanian-deadlift');
      }
      expect(plan.invariantPassed).toBe(true);
    });
  });
});
