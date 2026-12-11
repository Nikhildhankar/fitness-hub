import { describe, it, expect } from 'vitest';
import {
  calculate1RM,
  calculateVolume,
  detectNewRecords,
  calculatePlates,
  evaluatePainGuidance
} from '../src/index.js';

describe('Records, Plates & Pain Triage Rules (WORK-07, WORK-08, WORK-09)', () => {
  describe('Epley Estimated 1RM and Volume Calculation', () => {
    it('calculates 1RM accurately using Epley formula', () => {
      // 1 rep is exactly the lifted weight
      expect(calculate1RM(100, 1)).toBe(100);

      // 100kg x 5 reps = 100 * (1 + 5/30) = 116.67kg
      expect(calculate1RM(100, 5)).toBe(116.67);

      // 80kg x 10 reps = 80 * (1 + 10/30) = 106.67kg
      expect(calculate1RM(80, 10)).toBe(106.67);

      // Invalid or 0 values
      expect(calculate1RM(0, 5)).toBe(0);
      expect(calculate1RM(100, 0)).toBe(0);
    });

    it('calculates set volume', () => {
      expect(calculateVolume(100, 5)).toBe(500);
      expect(calculateVolume(82.5, 8)).toBe(660);
      expect(calculateVolume(0, 10)).toBe(0);
    });
  });

  describe('Personal Record Detection', () => {
    it('detects all initial records on clean slate', () => {
      const sets = [
        { isWarmup: true, weightKg: 60, reps: 10 },
        { isWarmup: false, weightKg: 80, reps: 8 },
        { isWarmup: false, weightKg: 100, reps: 5 }
      ];

      const res = detectNewRecords({
        historicalRecords: {},
        sets,
        exerciseId: 'test-squat',
        date: '2026-10-26'
      });

      expect(res.newRecords.length).toBe(4);
      expect(res.updatedRecords.maxWeightKg).toBe(100);
      expect(res.updatedRecords.maxReps).toBe(8);
      expect(res.updatedRecords.estimated1RM).toBe(116.67);
      expect(res.updatedRecords.maxVolume).toBe(640); // 80 * 8 = 640 vs 100 * 5 = 500
    });

    it('detects only surpassed metrics on subsequent workout', () => {
      const historicalRecords = {
        maxWeightKg: 100,
        maxReps: 8,
        estimated1RM: 116.67,
        maxVolume: 640
      };

      // Heavier set: 105kg x 5 reps (estimated 1RM: 122.5, volume: 525)
      const sets = [{ isWarmup: false, weightKg: 105, reps: 5 }];

      const res = detectNewRecords({
        historicalRecords,
        sets,
        exerciseId: 'test-squat'
      });

      // max_weight and estimated_1rm should be new, max_reps and max_volume should not
      const recordTypes = res.newRecords.map((r) => r.type);
      expect(recordTypes).toContain('max_weight');
      expect(recordTypes).toContain('estimated_1rm');
      expect(recordTypes).not.toContain('max_reps');
      expect(recordTypes).not.toContain('max_volume');

      expect(res.updatedRecords.maxWeightKg).toBe(105);
      expect(res.updatedRecords.estimated1RM).toBe(122.5);
      expect(res.updatedRecords.maxReps).toBe(8);
    });
  });

  describe('Barbell Plate Calculator', () => {
    it('calculates symmetrical plates for 100kg on 20kg bar', () => {
      // Default plates [25, 20, 15, 10, ...]: 40kg = 1x25 + 1x15
      const res = calculatePlates({ targetWeightKg: 100, barWeightKg: 20 });
      expect(res.totalWeightKg).toBe(100);
      expect(res.remainderKg).toBe(0);
      expect(res.perSide).toEqual([
        { plate: 25, count: 1 },
        { plate: 15, count: 1 }
      ]);

      // With max 20kg plates [20, 15, 10, ...]: 40kg = 2x20
      const res20 = calculatePlates({
        targetWeightKg: 100,
        barWeightKg: 20,
        availablePlates: [20, 15, 10, 5, 2.5, 1.25]
      });
      expect(res20.perSide).toEqual([{ plate: 20, count: 2 }]);
    });

    it('calculates symmetrical plates for 62.5kg on 20kg bar', () => {
      const res = calculatePlates({ targetWeightKg: 62.5, barWeightKg: 20 });
      expect(res.totalWeightKg).toBe(62.5);
      expect(res.remainderKg).toBe(0);
      // 21.25kg per side: one 20kg plate, one 1.25kg plate
      expect(res.perSide).toEqual([
        { plate: 20, count: 1 },
        { plate: 1.25, count: 1 }
      ]);
    });

    it('handles target weight equal to bar weight', () => {
      const res = calculatePlates({ targetWeightKg: 20, barWeightKg: 20 });
      expect(res.totalWeightKg).toBe(20);
      expect(res.perSide.length).toBe(0);
      expect(res.remainderKg).toBe(0);
    });
  });

  describe('One-Tap Pain Button Triage Guidance', () => {
    it('triages high acute pain (>= 7) to see_clinician', () => {
      const res = evaluatePainGuidance({ pain: 8, region: 'lower_back', sensation: ['dull'] });
      expect(res.guidance).toBe('see_clinician');
      expect(res.action).toBe('stop');
      expect(res.summary).toContain('Stop exercise immediately');
    });

    it('triages nerve symptoms with moderate pain (>= 5) to see_clinician', () => {
      const res = evaluatePainGuidance({
        pain: 5,
        region: 'shoulder_l',
        sensation: ['tingling', 'sharp']
      });
      expect(res.guidance).toBe('see_clinician');
      expect(res.action).toBe('stop');
    });

    it('triages moderate musculoskeletal discomfort (4-6) to modify', () => {
      const res = evaluatePainGuidance({ pain: 5, region: 'knee_r', sensation: ['aching'] });
      expect(res.guidance).toBe('modify');
      expect(res.action).toBe('modify');
      expect(res.summary).toContain('Reduce load');
    });

    it('triages mild pain (1-3) to proceed with caution', () => {
      const res = evaluatePainGuidance({
        pain: 2,
        region: 'hamstring_l',
        sensation: ['tightness']
      });
      expect(res.guidance).toBe('stop');
      expect(res.action).toBe('proceed_with_caution');
    });
  });
});
