// Pure daily stretching & mobility generator (zero I/O, deterministic)
import { classify } from './classify.js';

export const DEFAULT_MOBILITY_MOVEMENTS = [
  {
    id: 'mob-cat-cow',
    name: 'Cat-Cow Flow',
    body_regions: ['lower_back', 'upper_back', 'neck'],
    kind: 'mobility',
    dose: { sets: 2, reps: 10, hold_s: 3, rest_s: 15 },
    cues: [
      'Inhale as your belly sinks and chest opens',
      'Exhale as you tuck your chin and round your spine'
    ],
    bilateral: true
  },
  {
    id: 'mob-thoracic-open-book',
    name: 'Side-Lying Thoracic Open Book',
    body_regions: ['upper_back', 'shoulder_l', 'shoulder_r'],
    kind: 'mobility',
    dose: { sets: 2, reps: 8, hold_s: 3, rest_s: 15 },
    cues: ['Keep knees stacked at 90 degrees', 'Follow hand with eyes as arm opens back'],
    bilateral: true
  },
  {
    id: 'mob-ankle-circles',
    name: 'Controlled Ankle Circles',
    body_regions: ['ankle_l', 'ankle_r'],
    kind: 'mobility',
    dose: { sets: 2, reps: 10, hold_s: 0, rest_s: 10 },
    cues: ['Draw the largest possible circle with your big toe', 'Move smoothly without jerking'],
    bilateral: true
  },
  {
    id: 'mob-hip-90-90-switch',
    name: '90-90 Hip Switches',
    body_regions: ['hip_l', 'hip_r', 'lower_back'],
    kind: 'mobility',
    dose: { sets: 2, reps: 8, hold_s: 4, rest_s: 20 },
    cues: [
      'Sit tall with front and back knees at 90 degrees',
      'Rotate hips smoothly to switch sides'
    ],
    bilateral: true
  },
  {
    id: 'str-childs-pose',
    name: 'Extended Child’s Pose',
    body_regions: ['lower_back', 'upper_back', 'shoulder_l', 'shoulder_r'],
    kind: 'stretch',
    dose: { sets: 2, reps: 1, hold_s: 45, rest_s: 15 },
    cues: [
      'Sink hips back toward heels',
      'Walk fingertips forward and breathe deeply into low back'
    ],
    bilateral: true
  },
  {
    id: 'str-standing-quad-stretch',
    name: 'Standing Quadriceps Stretch',
    body_regions: ['knee_l', 'knee_r', 'quads'],
    kind: 'stretch',
    dose: { sets: 2, reps: 1, hold_s: 30, rest_s: 15 },
    cues: ['Keep knees together and hips tucked', 'Hold wall for balance if needed'],
    bilateral: true
  },
  {
    id: 'str-cross-body-shoulder',
    name: 'Cross-Body Posterior Shoulder Stretch',
    body_regions: ['shoulder_l', 'shoulder_r'],
    kind: 'stretch',
    dose: { sets: 2, reps: 1, hold_s: 30, rest_s: 15 },
    cues: ['Keep shoulders depressed away from ears', 'Gently draw elbow across chest'],
    bilateral: true
  },
  {
    id: 'str-standing-calf-stretch',
    name: 'Wall Calf Stretch',
    body_regions: ['ankle_l', 'ankle_r', 'calves'],
    kind: 'stretch',
    dose: { sets: 2, reps: 1, hold_s: 30, rest_s: 15 },
    cues: ['Keep back heel flat on the floor', 'Shift weight forward until gentle stretch in calf'],
    bilateral: true
  }
];

/**
 * Generates an individualized daily stretching & mobility routine (REHAB-03).
 *
 * @param {Object} params
 * @param {string} [params.area] - Target body region or 'full_body'
 * @param {number} [params.minutes=10] - Routine duration in minutes (5 to 30)
 * @param {Array<Object>} [params.libraryExercises=[]] - Available exercises in db
 * @param {Array<Object>} [params.injuries=[]] - Active user injuries
 * @param {Array<Object>} [params.rules=[]] - Injury classification rules
 * @returns {Object} { area, targetMinutes, estimatedTotalSeconds, items }
 */
export function generateMobilityRoutine({
  area = 'full_body',
  minutes = 10,
  libraryExercises = [],
  injuries = [],
  rules = []
}) {
  const targetMinutes = Math.min(30, Math.max(5, Number(minutes) || 10));
  const targetSeconds = targetMinutes * 60;

  const normalizedInjuries = (injuries || []).map((inj) => ({
    ...inj,
    area: inj.area || inj.body_region || inj.body_region_code
  }));

  // Combine custom library exercises (if stretch/mobility) with default movements
  const pool = [
    ...libraryExercises.filter((e) => e.kind === 'stretch' || e.kind === 'mobility'),
    ...DEFAULT_MOBILITY_MOVEMENTS
  ];

  // Safe candidates filtering via injury rules engine
  const safeCandidates = [];
  const seenIds = new Set();

  for (const item of pool) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);

    const classification = classify(item, normalizedInjuries, rules);
    if (classification.action === 'block' || classification.action === 'review_required') {
      continue;
    }

    // Area relevance: if area specified, prefer matching body_regions
    const matchesArea =
      !area ||
      area === 'full_body' ||
      (Array.isArray(item.body_regions) &&
        item.body_regions.some((r) => r === area || r.startsWith(area) || area.startsWith(r)));

    safeCandidates.push({
      item,
      matchesArea,
      action: classification.action,
      modifyTo: classification.modifyTo
    });
  }

  // Sort candidates: relevant area first, then mobility (dynamic) before stretch (static)
  safeCandidates.sort((a, b) => {
    if (a.matchesArea !== b.matchesArea) return a.matchesArea ? -1 : 1;
    if (a.item.kind !== b.item.kind) return a.item.kind === 'mobility' ? -1 : 1;
    return 0;
  });

  const selectedItems = [];
  let currentDurationSeconds = 0;

  for (const { item, action, modifyTo } of safeCandidates) {
    if (currentDurationSeconds >= targetSeconds) break;

    const sets = item.dose?.sets || 2;
    const reps = item.dose?.reps || 10;
    const holdS = item.dose?.hold_s || 0;
    const restS = item.dose?.rest_s || 15;

    // Estimate item duration
    const workSeconds = holdS > 0 ? holdS * sets : reps * 3 * sets;
    const restTotal = restS * (sets - 1);
    const itemTotalSeconds = workSeconds + restTotal;

    selectedItems.push({
      exerciseId: item.id,
      name: item.name,
      kind: item.kind || 'mobility',
      dose: item.dose,
      cues: item.cues || ['Focus on calm diaphragmatic breathing throughout the movement'],
      bilateral: item.bilateral !== false,
      action,
      modifyTo
    });

    currentDurationSeconds += itemTotalSeconds;
  }

  return {
    area,
    targetMinutes,
    estimatedTotalSeconds: currentDurationSeconds,
    items: selectedItems
  };
}
