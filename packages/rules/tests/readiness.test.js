import { describe, it, expect } from 'vitest';
import { evaluateReadiness } from '../src/readiness.js';

describe('evaluateReadiness', () => {
  it('recommends heavier when sleep, energy are high and soreness is low', () => {
    const res = evaluateReadiness({ sleep: 5, soreness: 1, energy: 4 });
    expect(res.recommendation).toBe('heavier');
    expect(res.reason).toContain('progressive loading');
  });

  it('recommends lighter when 2 or more markers are poor (sleep <= 2, soreness >= 4, energy <= 2)', () => {
    // Poor sleep (2) + high soreness (4)
    const res1 = evaluateReadiness({ sleep: 2, soreness: 4, energy: 3 });
    expect(res1.recommendation).toBe('lighter');
    expect(res1.reason).toContain('Two or more');

    // Poor sleep (1) + low energy (2)
    const res2 = evaluateReadiness({ sleep: 1, soreness: 2, energy: 2 });
    expect(res2.recommendation).toBe('lighter');

    // High soreness (5) + low energy (1)
    const res3 = evaluateReadiness({ sleep: 4, soreness: 5, energy: 1 });
    expect(res3.recommendation).toBe('lighter');
  });

  it('recommends normal when only 1 marker is poor or values are moderate', () => {
    // Only 1 poor marker: poor sleep (2), but low soreness (2) and moderate energy (3)
    const res1 = evaluateReadiness({ sleep: 2, soreness: 2, energy: 3 });
    expect(res1.recommendation).toBe('normal');

    // All moderate
    const res2 = evaluateReadiness({ sleep: 3, soreness: 3, energy: 3 });
    expect(res2.recommendation).toBe('normal');
  });

  it('throws on invalid input values', () => {
    expect(() => evaluateReadiness({ sleep: 0, soreness: 3, energy: 3 })).toThrow();
    expect(() => evaluateReadiness({ sleep: 3, soreness: 6, energy: 3 })).toThrow();
    expect(() => evaluateReadiness({ sleep: 3, soreness: 3, energy: -1 })).toThrow();
  });
});
