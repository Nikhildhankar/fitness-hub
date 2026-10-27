import React from 'react';

/**
 * "Is It Working?" 8-Week Objective Retrospective Card (PROG-05)
 *
 * Strict requirements:
 * - Prominently displays: "Objective metrics only — no physique or photo judgement."
 * - Consumes 8-week trend summary metrics
 * - Evaluates rolling weight average rate of change
 * - Body circumferences (waist, hips, chest)
 * - Estimated 1RM strength progression on key movements
 * - Pain and joint discomfort trends
 */
export default function IsItWorkingCard({ summary }) {
  if (!summary) return null;

  const {
    weeksAnalyzed = 8,
    weightRatePerWeekKg = 0,
    currentRollingAvgKg = 74.5,
    measurements = {
      waistDeltaCm: -1.5,
      chestDeltaCm: 0.5,
      hipDeltaCm: 0
    },
    strengthTrends = [
      { exercise: 'Goblet Squat', changePercent: 5.2 },
      { exercise: 'Dumbbell Bench Press', changePercent: 4.0 },
      { exercise: 'Romanian Deadlift', changePercent: 6.5 }
    ],
    painTrends = [
      { region: 'Shoulder (L)', status: 'improving', detail: 'Pain rating down from 4/10 to 1/10' }
    ],
    conclusion = 'Training volume is driving steady strength adaptation while joint discomfort is trending down.'
  } = summary;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg space-y-4">
      {/* Header & Mandatory PROG-05 Non-Judgement Banner */}
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
            <h3 className="text-sm font-bold text-zinc-100">
              Is It Working? ({weeksAnalyzed}-Week Retrospective)
            </h3>
          </div>
          <span className="text-[11px] text-zinc-400 font-mono">Rolling 8-Wk Window</span>
        </div>

        {/* PROG-05 Mandatory Non-Judgement Notice */}
        <div className="mt-2.5 px-3 py-1.5 bg-zinc-950/80 border border-zinc-800 rounded-lg flex items-center space-x-2 text-[11px] text-cyan-300">
          <svg
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span className="font-medium">
            Objective metrics only — no physique or photo judgement.
          </span>
        </div>
      </div>

      {/* 4 Objective Trend Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {/* 1. Bodyweight Trend */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80 flex flex-col justify-between">
          <span className="text-zinc-400 font-medium">7-Day Rolling Weight</span>
          <div className="my-1.5">
            <div className="text-xl font-bold text-zinc-100 font-mono">
              {currentRollingAvgKg.toFixed(1)}{' '}
              <span className="text-xs font-normal text-zinc-400">kg</span>
            </div>
            <div className="text-[11px] text-zinc-400">
              {weightRatePerWeekKg > 0
                ? `+${weightRatePerWeekKg.toFixed(2)}`
                : weightRatePerWeekKg.toFixed(2)}{' '}
              kg / week
            </div>
          </div>
          <span className="text-[10px] text-zinc-500">
            Filtered against daily water fluctuation
          </span>
        </div>

        {/* 2. Circumference Changes */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80 flex flex-col justify-between">
          <span className="text-zinc-400 font-medium">Tape Measurements</span>
          <div className="my-1.5 space-y-0.5 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-zinc-400">Waist:</span>
              <span
                className={measurements.waistDeltaCm <= 0 ? 'text-emerald-400' : 'text-zinc-200'}
              >
                {measurements.waistDeltaCm > 0
                  ? `+${measurements.waistDeltaCm}`
                  : measurements.waistDeltaCm}{' '}
                cm
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Chest:</span>
              <span className="text-zinc-200">
                {measurements.chestDeltaCm > 0
                  ? `+${measurements.chestDeltaCm}`
                  : measurements.chestDeltaCm}{' '}
                cm
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Hips:</span>
              <span className="text-zinc-200">
                {measurements.hipDeltaCm > 0
                  ? `+${measurements.hipDeltaCm}`
                  : measurements.hipDeltaCm}{' '}
                cm
              </span>
            </div>
          </div>
          <span className="text-[10px] text-zinc-500">Measured at consistent weekly check-ins</span>
        </div>

        {/* 3. Strength Trends */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80 flex flex-col justify-between">
          <span className="text-zinc-400 font-medium">Estimated 1RM Strength</span>
          <div className="my-1.5 space-y-0.5 text-[11px]">
            {strengthTrends.slice(0, 3).map((st, idx) => (
              <div key={idx} className="flex justify-between">
                <span className="text-zinc-400 truncate max-w-[110px]">{st.exercise}:</span>
                <span className="text-emerald-400 font-semibold font-mono">
                  +{st.changePercent}%
                </span>
              </div>
            ))}
          </div>
          <span className="text-[10px] text-zinc-500">
            Epley-formula calculated from working sets
          </span>
        </div>

        {/* 4. Pain & Joint Trends */}
        <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80 flex flex-col justify-between">
          <span className="text-zinc-400 font-medium">Joint & Injury Status</span>
          <div className="my-1.5 space-y-1 text-[11px]">
            {painTrends.map((pt, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="flex items-center space-x-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${pt.status === 'improving' ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  />
                  <span className="text-zinc-200 font-medium">{pt.region}</span>
                </div>
                <div className="text-[10px] text-zinc-400 pl-3">{pt.detail}</div>
              </div>
            ))}
          </div>
          <span className="text-[10px] text-zinc-500">Assessed against active injury rules</span>
        </div>
      </div>

      {/* Synthesis Conclusion */}
      <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-xs text-zinc-300 flex items-center space-x-2.5">
        <span className="text-emerald-400 text-base">📊</span>
        <div className="flex-1">
          <span className="font-semibold text-zinc-200">Objective Synthesis: </span>
          <span>{conclusion}</span>
        </div>
      </div>
    </div>
  );
}
