import { describe, it, expect } from 'vitest';
import {
  rankSubstitutions,
  generateWarmUp,
  generateMobilityRoutine,
  generatePrehabBlock
} from '../src/index.js';

describe('review_required filtering invariant', () => {
  const highSeverityInjury = [
    { id: 'inj-1', area: 'shoulder_r', status: 'active', severity: 8, clinician_confirmed: false }
  ];

  const reviewRule = [
    {
      injury_area: 'shoulder_r',
      match_region: 'shoulder_r',
      action: 'review_required',
      reason: 'High severity requires clinician review'
    }
  ];

  const candidatePool = [
    {
      id: 'ex-review-shoulder',
      name: 'Shoulder Mobility Review Drill',
      movement_pattern: 'mobility',
      body_regions: ['shoulder_r'],
      equipment: ['bodyweight'],
      is_loaded: false,
      difficulty: 1
    },
    {
      id: 'ex-safe-hip',
      name: 'Hip Circle Mobility',
      movement_pattern: 'mobility',
      body_regions: ['hip_r'],
      equipment: ['bodyweight'],
      is_loaded: false,
      difficulty: 1
    }
  ];

  it('excludes review_required exercises from rankSubstitutions', () => {
    const subs = rankSubstitutions({
      targetExercise: {
        id: 'ex-target',
        movement_pattern: 'mobility',
        body_regions: ['shoulder_r']
      },
      injuries: highSeverityInjury,
      libraryExercises: candidatePool,
      rules: reviewRule
    });
    expect(subs.map((s) => s.exercise.id)).not.toContain('ex-review-shoulder');
  });

  it('excludes review_required exercises from generateWarmUp', () => {
    const warmup = generateWarmUp({
      mainExercises: [{ body_regions: ['shoulder_r'], equipment: ['bodyweight'] }],
      injuries: highSeverityInjury,
      libraryExercises: candidatePool,
      rules: reviewRule
    });
    expect(warmup.exercises.map((e) => e.exercise.id)).not.toContain('ex-review-shoulder');
  });

  it('excludes review_required exercises from generateMobilityRoutine and generatePrehabBlock', () => {
    const mobility = generateMobilityRoutine({
      area: 'shoulder_r',
      injuries: highSeverityInjury,
      libraryExercises: candidatePool,
      rules: reviewRule
    });
    expect(mobility.items.map((i) => i.exerciseId || i.exercise?.id || i.id)).not.toContain(
      'ex-review-shoulder'
    );

    const prehab = generatePrehabBlock({
      injuries: highSeverityInjury,
      libraryExercises: candidatePool,
      rules: reviewRule
    });
    expect((prehab?.items || []).map((i) => i.exerciseId || i.exercise?.id || i.id)).not.toContain(
      'ex-review-shoulder'
    );
  });
});
