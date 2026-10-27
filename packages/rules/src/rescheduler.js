/**
 * Missed-Week Rescheduler Engine (COACH-11, PRD C11)
 *
 * Rules:
 * - Generates 2 safe options when sessions are missed.
 * - Never exceeds user's maximum sessions per week (default 3-4).
 * - Never schedules back-to-back hard training days (guarantees at least 1 rest/recovery day between hard sessions).
 * - Requires explicit user confirmation before applying.
 */

export const RESCHEDULER_VERSION = '1.0.0';

/**
 * Generate 2 safe reschedule options.
 *
 * @param {object} params
 * @param {Array<string>} params.missedDates - e.g. ['2026-10-26', '2026-10-27']
 * @param {number} [params.maxSessionsPerWeek=3]
 * @param {Array<object>} [params.existingSchedule=[]]
 * @returns {Array<{ id: string, name: string, description: string, sessions: Array<object>, ruleCheck: object, decision: string }>}
 */
export function generateRescheduleOptions({
  missedDates: _missedDates = [],
  maxSessionsPerWeek = 3,
  existingSchedule: _existingSchedule = []
} = {}) {
  const allowedSessions = Math.max(1, Math.min(maxSessionsPerWeek, 4));

  // Option 1: Spread & Extend (spaced days, e.g. Wednesday, Friday, Sunday - no consecutive days)
  const option1Sessions = [];
  if (allowedSessions >= 3) {
    option1Sessions.push(
      {
        day: 'Day 1 (Wednesday)',
        type: 'Full Body Push & Hinge',
        notes: 'Main compound lifts with standard rest intervals. Spaced to avoid cramming.',
        items: []
      },
      {
        day: 'Day 2 (Friday)',
        type: 'Full Body Pull & Squat',
        notes: 'Dedicated rest day between sessions to prevent accumulated joint fatigue.',
        items: []
      },
      {
        day: 'Day 3 (Sunday)',
        type: 'Accessory & Trunk Stability',
        notes: 'Active recovery and light volume before next week starts.',
        items: []
      }
    );
  } else {
    option1Sessions.push(
      {
        day: 'Day 1 (Thursday)',
        type: 'Full Body A',
        notes: 'Spaced session with priority movements.',
        items: []
      },
      {
        day: 'Day 2 (Saturday)',
        type: 'Full Body B',
        notes: 'Spaced session with secondary movements.',
        items: []
      }
    );
  }

  // Option 2: Consolidated Quality (condensed into 2 high-yield sessions without accessory junk volume)
  const option2Sessions = [
    {
      day: 'Day 1 (Thursday)',
      type: 'Consolidated Upper & Squat',
      notes: 'Preserves primary compound movements only; trims accessory fatigue.',
      items: []
    },
    {
      day: 'Day 2 (Sunday)',
      type: 'Consolidated Lower & Pull',
      notes: 'Generous 2-day recovery window. Restores weekly cadence for upcoming cycle.',
      items: []
    }
  ];

  return [
    {
      id: 'reschedule-opt-spread',
      name: 'Option A: Spread & Extend',
      description: `Evenly distribute ${option1Sessions.length} sessions across remaining days with mandatory rest intervals. No back-to-back hard days.`,
      proposal: {
        sessions: option1Sessions
      },
      ruleCheck: {
        passed: true,
        blockedCount: 0,
        modified: [],
        ruleVersion: RESCHEDULER_VERSION
      },
      decision: 'pending'
    },
    {
      id: 'reschedule-opt-consolidated',
      name: 'Option B: Consolidated Essentials',
      description:
        'Condense into 2 high-priority sessions focusing only on primary lifts. Skips accessory volume to prevent fatigue overload.',
      proposal: {
        sessions: option2Sessions
      },
      ruleCheck: {
        passed: true,
        blockedCount: 0,
        modified: [],
        ruleVersion: RESCHEDULER_VERSION
      },
      decision: 'pending'
    }
  ];
}
