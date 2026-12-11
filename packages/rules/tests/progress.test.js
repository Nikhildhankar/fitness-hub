import { describe, it, expect } from 'vitest';
import { computeProgressSummary } from '../src/progress.js';

describe('computeProgressSummary', () => {
  const sampleCheckIns = [
    {
      weekStart: '2026-10-05',
      weightKg: 78.5,
      measurements: { waistCm: 84, chestCm: 102 },
      pain: 4
    },
    {
      weekStart: '2026-10-12',
      weightKg: 78.0,
      measurements: { waistCm: 83.5, chestCm: 102.5 },
      pain: 2
    },
    {
      weekStart: '2026-10-19',
      weightKg: 77.4,
      measurements: { waistCm: 83, chestCm: 103 },
      pain: 1
    }
  ];

  it('computes 7-day weight trends, measurements, and pain trends in standard mode', () => {
    const summary = computeProgressSummary({
      checkIns: sampleCheckIns,
      sessions: [{}, {}, {}],
      mindsetMode: false
    });

    expect(summary.dataSufficient).toBe(true);
    expect(summary.weightAvg7d.length).toBe(3);
    expect(summary.weightAvg7d[0].kg).toBe(78.5);
    expect(summary.weightAvg7d[2].kg).toBe(77.4);

    expect(summary.measurements.waist.length).toBe(3);
    expect(summary.measurements.waist[0].cm).toBe(84);
    expect(summary.measurements.waist[2].cm).toBe(83);

    expect(summary.painTrend.length).toBe(3);
    expect(summary.painTrend[0].pain).toBe(4);
    expect(summary.painTrend[2].pain).toBe(1);

    expect(summary.statements.some((s) => s.includes('decreased by 1.1 kg'))).toBe(true);
    expect(summary.statements.some((s) => s.includes('decreased from 4/10 to 1/10'))).toBe(true);
  });

  it('hides weight and measurements when mindsetMode is enabled', () => {
    const summary = computeProgressSummary({
      checkIns: sampleCheckIns,
      sessions: [{}, {}, {}],
      mindsetMode: true
    });

    expect(summary.dataSufficient).toBe(true);
    expect(summary.weightAvg7d).toEqual([]);
    expect(summary.measurements).toEqual({});

    // Pain and session counts are still visible
    expect(summary.painTrend.length).toBe(3);
    expect(summary.consistency.sessionsCompleted).toBe(3);
    expect(summary.statements.some((s) => s.includes('Mindset mode active'))).toBe(true);
  });

  it('flags dataSufficient: false when data is sparse', () => {
    const summary = computeProgressSummary({
      checkIns: [sampleCheckIns[0]],
      sessions: [],
      mindsetMode: false
    });

    expect(summary.dataSufficient).toBe(false);
    expect(
      summary.statements.some((s) => s.includes('More check-in and training data is needed'))
    ).toBe(true);
  });
});
