import React from 'react';

/**
 * Coach Weekly Review Card (COACH-11)
 *
 * Displays:
 * - Consistency streak indicator
 * - Strength highlights list
 * - Recovery assessment (sleep, soreness, fatigue)
 * - Exactly one actionable change for next week
 */
export default function CoachWeeklyReviewCard({ review, onOpenCoach, onDismiss }) {
  if (!review) return null;

  const {
    streak = 0,
    sessionsCompleted = 0,
    targetSessions = 4,
    strengthHighlights = [],
    recoveryStatus = 'balanced',
    recoveryAssessment = 'Recovery markers are within expected ranges.',
    actionableChange = 'Maintain current working loads on compound lifts.',
    periodLabel = 'Past 7 Days'
  } = review;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
      {/* Accent glow header */}
      <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-950 border border-blue-800 flex items-center justify-center text-blue-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Weekly Training Review</h3>
            <span className="text-[11px] text-zinc-400">{periodLabel}</span>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-zinc-500 hover:text-zinc-300 p-1 rounded-md transition-colors"
            aria-label="Dismiss review card"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
        {/* Consistency Streak */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1">Consistency Streak</div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-black text-emerald-400">{streak}</span>
            <span className="text-xs text-zinc-400">weeks on track</span>
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {sessionsCompleted} of {targetSessions} sessions completed this week
          </div>
        </div>

        {/* Recovery Assessment */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1">Recovery Status</div>
          <div className="flex items-center space-x-1.5">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                recoveryStatus === 'fatigued'
                  ? 'bg-amber-500'
                  : recoveryStatus === 'strained'
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
              }`}
            />
            <span className="text-sm font-semibold capitalize text-zinc-200">{recoveryStatus}</span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400 leading-snug">{recoveryAssessment}</p>
        </div>

        {/* Strength Highlights */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1">Strength Highlights</div>
          {strengthHighlights.length === 0 ? (
            <p className="text-[11px] text-zinc-500 italic">No PRs recorded this week.</p>
          ) : (
            <ul className="space-y-1">
              {strengthHighlights.slice(0, 2).map((item, idx) => (
                <li key={idx} className="text-[11px] text-zinc-300 flex items-center space-x-1">
                  <span className="text-emerald-400 font-bold">↑</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Exactly One Actionable Change */}
      <div className="p-3.5 bg-blue-950/30 border border-blue-900/50 rounded-xl flex items-start space-x-3">
        <div className="p-1.5 rounded-lg bg-blue-900/60 text-blue-300 shrink-0 mt-0.5">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold text-blue-200">Recommended Action For Next Week</div>
          <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">{actionableChange}</p>
        </div>
        {onOpenCoach && (
          <button
            type="button"
            onClick={onOpenCoach}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white shrink-0 transition-colors"
          >
            Chat Coach
          </button>
        )}
      </div>
    </div>
  );
}
