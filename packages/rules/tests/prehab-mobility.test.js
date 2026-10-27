import { describe, it, expect } from 'vitest';
import { generateMobilityRoutine, DEFAULT_MOBILITY_MOVEMENTS } from '../src/mobility.js';
import { generatePrehabBlock, insertPrehabBlock, DEFAULT_PREHAB_MOVEMENTS } from '../src/prehab.js';

describe('Daily Stretching, Mobility & Prehab Generators (REHAB-03, REHAB-04)', () => {
  describe('generateMobilityRoutine', () => {
    it('generates a routine with default mobility and stretch movements', () => {
      const routine = generateMobilityRoutine({
        area: 'lower_back',
        minutes: 10,
      });

      expect(routine.area).toBe('lower_back');
      expect(routine.targetMinutes).toBe(10);
      expect(routine.items.length).toBeGreaterThan(0);
      expect(routine.estimatedTotalSeconds).toBeGreaterThan(0);
      expect(routine.items[0]).toHaveProperty('name');
      expect(routine.items[0]).toHaveProperty('dose');
      expect(routine.items[0]).toHaveProperty('cues');
    });

    it('filters out exercises blocked by injury rules', () => {
      const injuries = [{ area: 'lower_back', severity: 8 }];
      const rules = [
        {
          injury_area: 'lower_back',
          action: 'block',
          match_exercise_id: 'mob-cat-cow',
          reason_user: 'Severe lumbar flare-up',
        },
      ];

      const routine = generateMobilityRoutine({
        area: 'lower_back',
        minutes: 15,
        injuries,
        rules,
      });

      const hasBlocked = routine.items.some(i => i.exerciseId === 'mob-cat-cow');
      expect(hasBlocked).toBe(false);
    });
  });

  describe('generatePrehabBlock & insertPrehabBlock', () => {
    it('returns null when user has no active injuries', () => {
      const block = generatePrehabBlock({
        injuries: [],
      });
      expect(block).toBeNull();
    });

    it('generates prehab targeting injured area (e.g. shoulder)', () => {
      const injuries = [{ body_region: 'shoulder_r' }];
      const block = generatePrehabBlock({
        injuries,
        maxMinutes: 8,
      });

      expect(block).not.toBeNull();
      expect(block.exercises.length).toBeGreaterThan(0);
      const targetsShoulder = block.exercises.some(e =>
        e.exercise.body_regions?.includes('shoulder_r') || e.exercise.body_regions?.includes('shoulder_l')
      );
      expect(targetsShoulder).toBe(true);
    });

    it('inserts prehab block into session plan and recalculates estimated duration', () => {
      const mockSession = {
        seed: 42,
        targetMinutes: 30,
        warmup: { durationSeconds: 300, exercises: [] },
        main: { durationSeconds: 1200, exercises: [] },
        cooldown: { durationSeconds: 300, exercises: [] },
        estimatedTotalSeconds: 1800,
      };

      const prehabBlock = {
        targetMinutes: 5,
        durationSeconds: 300,
        exercises: [{ exercise: { id: 'prehab-bird-dog', name: 'Bird Dog' } }],
      };

      const updated = insertPrehabBlock({
        sessionPlan: mockSession,
        prehabBlock,
      });

      expect(updated.prehab).toBeDefined();
      expect(updated.prehab.durationSeconds).toBe(300);
      expect(updated.estimatedTotalSeconds).toBe(2100);
    });
  });
});
