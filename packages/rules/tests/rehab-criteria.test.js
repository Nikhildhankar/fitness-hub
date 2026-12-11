import { describe, it, expect } from 'vitest';
import {
  evaluateGraduationCriteria,
  checkPainStepBack,
  getNextPhase,
  getPreviousPhase,
  REHAB_PHASES_ORDER
} from '../src/rehab-criteria.js';

describe('Rehab Graduation Criteria & State Machine (REHAB-02, REHAB-08, Algorithm 5.2)', () => {
  describe('Phase Progression and Step-Back Order', () => {
    it('defines the strict progression order', () => {
      expect(REHAB_PHASES_ORDER).toEqual(['phase_1', 'phase_2', 'phase_3', 'return', 'completed']);
    });

    it('advances sequentially through phases', () => {
      expect(getNextPhase('phase_1')).toBe('phase_2');
      expect(getNextPhase('phase_2')).toBe('phase_3');
      expect(getNextPhase('phase_3')).toBe('return');
      expect(getNextPhase('return')).toBe('completed');
      expect(getNextPhase('completed')).toBe('completed');
    });

    it('steps back correctly but stays at phase_1 if already at phase_1', () => {
      expect(getPreviousPhase('completed')).toBe('return');
      expect(getPreviousPhase('return')).toBe('phase_3');
      expect(getPreviousPhase('phase_3')).toBe('phase_2');
      expect(getPreviousPhase('phase_2')).toBe('phase_1');
      expect(getPreviousPhase('phase_1')).toBe('phase_1'); // PRD 5.2 stay if phase_1
    });
  });

  describe('evaluateGraduationCriteria', () => {
    const mockCriteria = [
      { type: 'pain_max', value: 2, label: 'Pain <= 2/10' },
      { type: 'sessions_completed', value: 6, label: '6 sessions logged' },
      { type: 'days_in_phase_min', value: 14, label: 'At least 14 days in phase' },
      { type: 'rom_self_report', label: 'Pain-free range of motion' },
      { type: 'strength_test_self_report', label: 'Single leg balance test' }
    ];

    it('returns eligible: false when criteria are not satisfied', () => {
      const logs = [
        { on_date: '2026-09-10', pain_after: 4, completed_items: [{ done: true }] },
        { on_date: '2026-09-08', pain_after: 3, completed_items: [{ done: true }] }
      ];

      const res = evaluateGraduationCriteria({
        criteria: mockCriteria,
        logs,
        phaseStartedOn: '2026-09-01',
        currentDate: '2026-09-10', // 9 days in phase
        userAnswers: { rom_self_report: false, strength_test_self_report: false }
      });

      expect(res.eligible).toBe(false);
      expect(res.criteriaStatus.length).toBe(5);

      const painStatus = res.criteriaStatus.find((c) => c.type === 'pain_max');
      expect(painStatus.met).toBe(false); // 4 > 2
      expect(painStatus.current).toBe(4);

      const sessionStatus = res.criteriaStatus.find((c) => c.type === 'sessions_completed');
      expect(sessionStatus.met).toBe(false); // 2 < 6
      expect(sessionStatus.current).toBe(2);

      const daysStatus = res.criteriaStatus.find((c) => c.type === 'days_in_phase_min');
      expect(daysStatus.met).toBe(false); // 9 < 14
      expect(daysStatus.current).toBe(9);

      const romStatus = res.criteriaStatus.find((c) => c.type === 'rom_self_report');
      expect(romStatus.met).toBe(false);

      const strengthStatus = res.criteriaStatus.find((c) => c.type === 'strength_test_self_report');
      expect(strengthStatus.met).toBe(false);
    });

    it('returns eligible: true when all 5 criteria types are satisfied', () => {
      const logs = [
        { on_date: '2026-09-20', pain_after: 1, completed_items: [{ done: true }] },
        { on_date: '2026-09-18', pain_after: 2, completed_items: [{ done: true }] },
        { on_date: '2026-09-16', pain_after: 2, completed_items: [{ done: true }] },
        { on_date: '2026-09-14', pain_after: 2, completed_items: [{ done: true }] },
        { on_date: '2026-09-12', pain_after: 3, completed_items: [{ done: true }] },
        { on_date: '2026-09-10', pain_after: 3, completed_items: [{ done: true }] }
      ];

      const res = evaluateGraduationCriteria({
        criteria: mockCriteria,
        logs,
        phaseStartedOn: '2026-09-01',
        currentDate: '2026-09-20', // 19 days in phase
        userAnswers: { rom_self_report: true, strength_test_self_report: true }
      });

      expect(res.eligible).toBe(true);
      expect(res.criteriaStatus.every((c) => c.met)).toBe(true);
    });

    it('handles empty criteria gracefully', () => {
      const res = evaluateGraduationCriteria({ criteria: [] });
      expect(res.eligible).toBe(true);
      expect(res.criteriaStatus).toEqual([]);
    });
  });

  describe('checkPainStepBack (Algorithm 5.2, REHAB-08)', () => {
    const stopThreshold = { pain_max: 3 };

    it('does not step back with fewer than 2 logs', () => {
      const res = checkPainStepBack({
        logs: [{ on_date: '2026-09-10', pain_after: 8 }],
        stopThreshold
      });
      expect(res.shouldStepBack).toBe(false);
    });

    it('does not step back when pain remains below or at threshold', () => {
      const res = checkPainStepBack({
        logs: [
          { on_date: '2026-09-12', pain_after: 2 },
          { on_date: '2026-09-10', pain_after: 3 }
        ],
        stopThreshold
      });
      expect(res.shouldStepBack).toBe(false);
    });

    it('triggers step back when pain exceeds threshold in 2 consecutive sessions', () => {
      const res = checkPainStepBack({
        logs: [
          { on_date: '2026-09-14', pain_after: 4 },
          { on_date: '2026-09-12', pain_after: 4 }
        ],
        stopThreshold
      });
      expect(res.shouldStepBack).toBe(true);
      expect(res.reason).toContain(
        'Pain exceeded threshold (3/10) in 2 consecutive sessions (4/10 then 4/10)'
      );
    });

    it('triggers step back when pain worsens above threshold across consecutive sessions', () => {
      const res = checkPainStepBack({
        logs: [
          { on_date: '2026-09-14', pain_after: 6 },
          { on_date: '2026-09-12', pain_after: 4 }
        ],
        stopThreshold
      });
      expect(res.shouldStepBack).toBe(true);
      expect(res.reason).toContain('Pain escalated');
    });
  });
});
