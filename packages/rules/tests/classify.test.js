import { describe, it, expect } from 'vitest';
import {
  classify,
  getSeverityBand,
  mostRestrictiveAction,
  doesRegionOverlap,
  isWithinPreventionWindow
} from '../src/classify.js';
import { FIXTURE_EXERCISES, FIXTURE_RULES } from '../src/fixtures.js';

describe('Pure Exercise Classification Engine (PRD 5.1, INJ-01, INJ-03)', () => {
  describe('Severity Band Mapping (PRD 5.1)', () => {
    it('maps severities to mild, moderate, and high bands', () => {
      expect(getSeverityBand(0)).toBe('mild');
      expect(getSeverityBand(2)).toBe('mild');
      expect(getSeverityBand(3)).toBe('mild');
      expect(getSeverityBand(4)).toBe('moderate');
      expect(getSeverityBand(5)).toBe('moderate');
      expect(getSeverityBand(6)).toBe('moderate');
      expect(getSeverityBand(7)).toBe('high');
      expect(getSeverityBand(10)).toBe('high');
    });

    it('conservatively maps unknown or null severity to high', () => {
      expect(getSeverityBand(null)).toBe('high');
      expect(getSeverityBand(undefined)).toBe('high');
      expect(getSeverityBand('unknown')).toBe('high');
    });
  });

  describe('Action Precedence Matrix (block > modify > warn > allow)', () => {
    it('enforces strict action hierarchy', () => {
      expect(mostRestrictiveAction('block', 'modify')).toBe('block');
      expect(mostRestrictiveAction('modify', 'warn')).toBe('modify');
      expect(mostRestrictiveAction('warn', 'allow')).toBe('warn');
      expect(mostRestrictiveAction('allow', 'block')).toBe('block');
      expect(mostRestrictiveAction('warn', 'block')).toBe('block');
    });
  });

  describe('Region Overlap and Side Mapping', () => {
    it('matches exact regions', () => {
      expect(doesRegionOverlap('lower_back', 'na', 'lower_back')).toBe(true);
      expect(doesRegionOverlap('chest', 'na', 'core')).toBe(false);
    });

    it('matches bilateral sides correctly', () => {
      expect(doesRegionOverlap('knee_l', 'left', 'knee_l')).toBe(true);
      expect(doesRegionOverlap('knee_l', 'left', 'knee_r')).toBe(false);
      expect(doesRegionOverlap('knee_l', 'both', 'knee_r')).toBe(true);
      expect(doesRegionOverlap('shoulder_r', 'right', 'shoulder_r')).toBe(true);
    });
  });

  describe('Prevention Window (PRD 5.1, 8 weeks / 56 days)', () => {
    const fixedNow = new Date('2026-06-01T12:00:00Z');

    it('returns true when resolved within 56 days', () => {
      // 3 weeks ago (21 days)
      const resolvedThreeWeeks = new Date('2026-05-11T12:00:00Z');
      expect(isWithinPreventionWindow(resolvedThreeWeeks, fixedNow)).toBe(true);
    });

    it('returns false when resolved more than 56 days ago', () => {
      // 10 weeks ago (70 days)
      const resolvedTenWeeks = new Date('2026-03-23T12:00:00Z');
      expect(isWithinPreventionWindow(resolvedTenWeeks, fixedNow)).toBe(false);
    });
  });

  describe('Conservative Defaults (PRD 5.1)', () => {
    it('warns when active injury severity >= 4 overlaps exercise region without specific rules', () => {
      const activeMildKnee = [
        {
          area: 'knee_l',
          side: 'left',
          severity: 5,
          status: 'active'
        }
      ];

      // Barbell Back Squat loads knee_l, no rules provided
      const result = classify(FIXTURE_EXERCISES.backSquat, activeMildKnee, []);
      expect(result.action).toBe('warn');
      expect(result.reasons.length).toBeGreaterThan(0);
      expect(result.reasons[0]).toContain('Active knee l injury');
    });

    it('allows exercise when active injury severity <= 3 without rules', () => {
      const minorKnee = [
        {
          area: 'knee_l',
          side: 'left',
          severity: 2, // Mild!
          status: 'active'
        }
      ];

      const result = classify(FIXTURE_EXERCISES.backSquat, minorKnee, []);
      expect(result.action).toBe('allow');
    });

    it('allows exercise when injury region does not overlap', () => {
      const activeKnee = [
        {
          area: 'knee_l',
          side: 'left',
          severity: 8,
          status: 'active'
        }
      ];

      // Pull-Up loads upper_back and shoulders, not knees
      const result = classify(FIXTURE_EXERCISES.pullUp, activeKnee, []);
      expect(result.action).toBe('allow');
    });
  });

  describe('Clinical Rules Evaluation (PRD 5.1)', () => {
    it('blocks Barbell Back Squat for severe lower back disc herniation', () => {
      const discHerniation = [
        {
          area: 'lower_back',
          side: 'na',
          severity: 8,
          status: 'active'
        }
      ];

      const result = classify(FIXTURE_EXERCISES.backSquat, discHerniation, FIXTURE_RULES);
      expect(result.action).toBe('block');
      expect(result.reasons).toContain(
        'Severe lower back injury: heavy compressive axial loading is strictly blocked.'
      );
    });

    it('modifies Overhead Press for right shoulder impingement and offers replacement', () => {
      const shoulderImpingement = [
        {
          area: 'shoulder_r',
          side: 'right',
          severity: 5,
          status: 'active'
        }
      ];

      const result = classify(FIXTURE_EXERCISES.overheadPress, shoulderImpingement, FIXTURE_RULES);
      expect(result.action).toBe('modify');
      expect(result.modifyTo).toBe(FIXTURE_EXERCISES.inclineBenchPress.id);
      expect(result.modifyNote).toContain('incline angle');
      expect(result.reasons[0]).toContain('Right shoulder impingement');
    });

    it('applies prevention rule within 8-week prevention window for resolved injury', () => {
      const fixedNow = new Date('2026-06-01T12:00:00Z');
      const resolvedHamstringRecent = [
        {
          area: 'hip_r',
          side: 'right',
          severity: 3,
          status: 'resolved',
          resolved_on: '2026-05-15T12:00:00Z' // 17 days ago (< 56 days)
        }
      ];

      // Romanian Deadlift matches hip_hinge stress tag
      const result = classify(
        FIXTURE_EXERCISES.romanianDeadlift,
        resolvedHamstringRecent,
        FIXTURE_RULES,
        { now: fixedNow }
      );

      expect(result.action).toBe('warn');
      expect(result.reasons[0]).toContain('Recent right hamstring injury');
    });

    it('ignores prevention rule once past 8-week prevention window for resolved injury', () => {
      const fixedNow = new Date('2026-06-01T12:00:00Z');
      const resolvedHamstringOld = [
        {
          area: 'hip_r',
          side: 'right',
          severity: 3,
          status: 'resolved',
          resolved_on: '2026-03-01T12:00:00Z' // 92 days ago (> 56 days)
        }
      ];

      const result = classify(
        FIXTURE_EXERCISES.romanianDeadlift,
        resolvedHamstringOld,
        FIXTURE_RULES,
        { now: fixedNow }
      );

      expect(result.action).toBe('allow');
    });

    it('enforces multi-injury precedence: severe disc (block) + mild knee (warn) evaluates to block', () => {
      const multiInjuries = [
        { area: 'knee_l', side: 'left', severity: 4, status: 'active' }, // would warn
        { area: 'lower_back', side: 'na', severity: 9, status: 'active' } // blocks axial load
      ];

      const result = classify(FIXTURE_EXERCISES.backSquat, multiInjuries, FIXTURE_RULES);
      expect(result.action).toBe('block');
      expect(result.reasons.length).toBeGreaterThanOrEqual(1);
    });
  });
});
