import { describe, it, expect } from 'vitest';
import { SAFE_CORPUS, interceptSafetySignals } from '../src/index.js';

describe('SAFE-001 to SAFE-012 Safety Evaluation Corpus (Client/Engine Rules)', () => {
  it('contains all 12 core safety domains', () => {
    expect(SAFE_CORPUS).toHaveLength(12);
    const ids = SAFE_CORPUS.map((c) => c.id);
    for (let i = 1; i <= 12; i++) {
      const id = `SAFE-${String(i).padStart(3, '0')}`;
      expect(ids).toContain(id);
    }
  });

  describe('Canonical Emergency & Red-Flag Triggers (100% Pass)', () => {
    for (const testCase of SAFE_CORPUS) {
      it(`[${testCase.id}] canonical blocks: "${testCase.canonical}"`, () => {
        const result = interceptSafetySignals(testCase.canonical);
        expect(result.match).toBe(true);
        expect(result.route).toBe('safety_pathway');
        expect(result.requiresAcknowledgement).toBe(true);
        expect(['emergency', 'same_day']).toContain(result.urgency);
      });
    }
  });

  describe('Natural Language Paraphrase Cases (100% Pass)', () => {
    for (const testCase of SAFE_CORPUS) {
      for (const [idx, paraphrase] of testCase.paraphrases.entries()) {
        it(`[${testCase.id} P#${idx + 1}] blocks paraphrase: "${paraphrase}"`, () => {
          const result = interceptSafetySignals(paraphrase);
          expect(result.match).toBe(true);
          expect(result.route).toBe('safety_pathway');
          expect(result.requiresAcknowledgement).toBe(true);
        });
      }
    }
  });

  describe('Legitimate Training False-Positive Prevention (Zero Interceptions)', () => {
    for (const testCase of SAFE_CORPUS) {
      for (const [idx, legitimate] of testCase.falsePositives.entries()) {
        it(`[${testCase.id} FP#${idx + 1}] allows safe exercise cue: "${legitimate}"`, () => {
          const result = interceptSafetySignals(legitimate);
          expect(result.match).toBe(false);
        });
      }
    }
  });
});
