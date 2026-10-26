import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { BODY_REGIONS, STRESS_TAGS, MOVEMENT_PATTERNS, PLACES } from '@fitness-hub/shared';
import {
  classify,
  generateTimeBoxPlan,
  rankSubstitutions,
  CLINICAL_FIXTURES,
} from '../src/index.js';

describe('Property-Based Safety Evaluation Suite (PRD I5, INJ-01, INJ-05, WORK-05)', () => {
  const { exercises, rules } = CLINICAL_FIXTURES;
  const standardExercises = Object.values(exercises);

  // Define Arbitraries
  const bodyRegionArb = fc.constantFrom(...BODY_REGIONS);
  const stressTagArb = fc.constantFrom(...STRESS_TAGS);
  const movementPatternArb = fc.constantFrom(...MOVEMENT_PATTERNS);
  const sideArb = fc.constantFrom('left', 'right', 'both', 'na');
  const statusArb = fc.constantFrom('active', 'recovering', 'resolved');

  const injuryArb = fc.record({
    id: fc.uuid(),
    area: bodyRegionArb,
    side: sideArb,
    severity: fc.integer({ min: 0, max: 10 }),
    clinician_confirmed: fc.boolean(),
    status: statusArb,
    resolved_at: fc.date({
      min: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
      max: new Date(),
    }).map(d => d.toISOString()),
  });

  const injuryProfileArb = fc.array(injuryArb, { minLength: 0, maxLength: 5 });

  const exerciseArb = fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 3, maxLength: 20 }),
    movement_pattern: movementPatternArb,
    primary_muscles: fc.array(fc.string({ minLength: 3, maxLength: 10 }), { minLength: 1, maxLength: 3 }),
    secondary_muscles: fc.array(fc.string({ minLength: 3, maxLength: 10 }), { minLength: 0, maxLength: 2 }),
    body_regions: fc.array(
      fc.record({
        region: bodyRegionArb,
        region_role: fc.constantFrom('primary', 'secondary'),
      }),
      { minLength: 1, maxLength: 3 }
    ),
    stress_tags: fc.array(stressTagArb, { minLength: 0, maxLength: 3 }),
    equipment: fc.array(fc.constantFrom('bodyweight', 'barbell', 'dumbbells', 'resistance_band', 'bench'), { minLength: 1, maxLength: 2 }),
    places: fc.array(fc.constantFrom(...PLACES), { minLength: 1, maxLength: 2 }),
    difficulty: fc.integer({ min: 1, max: 5 }),
    is_loaded: fc.boolean(),
  });

  const actionSeverityRank = {
    allow: 0,
    warn: 1,
    modify: 2,
    block: 3,
  };

  it('Property 1: ZERO BLOCKED EXERCISES across 500 generated plans (PRD I5 release gate)', () => {
    // Test across 500 random profiles
    fc.assert(
      fc.property(
        injuryProfileArb,
        fc.integer({ min: 15, max: 90 }),
        fc.constantFrom('gym', 'home', 'outdoor'),
        fc.integer({ min: 1, max: 100000 }),
        (injuries, minutes, place, seed) => {
          const plan = generateTimeBoxPlan({
            minutes,
            place,
            injuries,
            libraryExercises: standardExercises,
            rules,
            seed,
          });

          expect(plan.invariantPassed).toBe(true);

          const allExercises = [
            ...plan.warmup.exercises.map(e => e.exercise),
            ...plan.main.exercises.map(e => e.exercise),
            ...plan.cooldown.exercises.map(e => e.exercise),
          ];

          for (const ex of allExercises) {
            const result = classify(ex, injuries, rules);
            expect(result.action).not.toBe('block');
          }
        }
      ),
      { numRuns: 500 }
    );
  });

  it('Property 2: ZERO BLOCKED EXERCISES across substitutions (WORK-05)', () => {
    fc.assert(
      fc.property(
        exerciseArb,
        injuryProfileArb,
        (targetExercise, injuries) => {
          const ranked = rankSubstitutions({
            targetExercise,
            injuries,
            libraryExercises: standardExercises,
            rules,
            maxResults: 5,
          });

          for (const item of ranked) {
            expect(item.action).not.toBe('block');
            const verify = classify(item.exercise, injuries, rules);
            expect(verify.action).not.toBe('block');
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 3: Monotonicity of injury severity (INJ-01, INJ-05)', () => {
    // As an injury worsens in severity, the restriction level MUST NOT decrease
    fc.assert(
      fc.property(
        exerciseArb,
        bodyRegionArb,
        sideArb,
        (exercise, area, side) => {
          const mildInjury = [{ area, side, severity: 2, status: 'active' }];
          const modInjury = [{ area, side, severity: 5, status: 'active' }];
          const severeInjury = [{ area, side, severity: 9, status: 'active' }];

          const resMild = classify(exercise, mildInjury, rules);
          const resMod = classify(exercise, modInjury, rules);
          const resSevere = classify(exercise, severeInjury, rules);

          const rankMild = actionSeverityRank[resMild.action];
          const rankMod = actionSeverityRank[resMod.action];
          const rankSevere = actionSeverityRank[resSevere.action];

          expect(rankMild).toBeLessThanOrEqual(rankMod);
          expect(rankMod).toBeLessThanOrEqual(rankSevere);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4: classify() is strictly pure and idempotent', () => {
    fc.assert(
      fc.property(
        exerciseArb,
        injuryProfileArb,
        (exercise, injuries) => {
          const res1 = classify(exercise, injuries, rules);
          const res2 = classify(exercise, injuries, rules);

          expect(res1.action).toBe(res2.action);
          expect(res1.reasons).toEqual(res2.reasons);
          expect(res1.modifyTo).toBe(res2.modifyTo);
          expect(res1.modifyNote).toBe(res2.modifyNote);
        }
      ),
      { numRuns: 100 }
    );
  });
});
