/**
 * Rapid in-session pain triage engine.
 * Maps pain score (0-10) and sensations to immediate safety guidance (stop, modify, see_clinician).
 */
export function evaluatePainGuidance({ pain, region, sensation = [] }) {
  const p = parseInt(pain, 10);
  const sens = Array.isArray(sensation) ? sensation : [];

  const nerveSensations = ['numbness', 'tingling', 'radiating', 'electric', 'shooting'];
  const hasNerveSensation = sens.some((s) => nerveSensations.includes(s.toLowerCase()));
  const isSharp = sens.some((s) => s.toLowerCase() === 'sharp');

  // High severity or nerve red-flag
  if (p >= 7 || (p >= 5 && hasNerveSensation)) {
    return {
      guidance: 'see_clinician',
      action: 'stop',
      summary:
        'High acute pain or potential nerve involvement detected. Stop exercise immediately and consult a healthcare clinician.',
      pain: p,
      region,
      sensation: sens
    };
  }

  // Moderate discomfort or sharp pain
  if (p >= 4 || isSharp) {
    return {
      guidance: 'modify',
      action: 'modify',
      summary:
        'Moderate discomfort. Reduce load, shorten range of motion, or swap to a pain-free alternative.',
      pain: p,
      region,
      sensation: sens
    };
  }

  // Mild pain
  return {
    guidance: 'stop',
    action: 'proceed_with_caution',
    summary:
      'Mild sensation. Proceed with caution, ensure thorough warm-up, and stop if sensation escalates.',
    pain: p,
    region,
    sensation: sens
  };
}
