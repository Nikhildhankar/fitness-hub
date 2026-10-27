import React from 'react';

/**
 * Objective Progress Summary Card ("Is it working?").
 * (PRD P5, P6, PROG-04)
 *
 * @param {Object} props
 * @param {Object} props.summary - { dataSufficient, weightAvg7d, measurements, consistency, painTrend, statements }
 * @param {boolean} [props.mindsetMode=false]
 * @param {Function} [props.onToggleMindsetMode]
 */
export function ProgressSummaryCard({
  summary,
  mindsetMode = false,
  onToggleMindsetMode
}) {
  if (!summary) return null;

  const {
    dataSufficient,
    weightAvg7d = [],
    measurements = {},
    consistency = { consistencyScore: 0, sessionsCompleted: 0 },
    painTrend = [],
    statements = []
  } = summary;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
            Objective Trends
          </span>
          <h2 className="text-xl font-bold text-white">Is It Working?</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Objective numbers and habits only — zero AI judgment of physique or photos.
          </p>
        </div>

        {onToggleMindsetMode && (
          <button
            type="button"
            onClick={onToggleMindsetMode}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
              mindsetMode
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            🌱 Mindset Mode: {mindsetMode ? 'Active' : 'Off'}
          </button>
        )}
      </div>

      {/* Mindset Mode Notice */}
      {mindsetMode && (
        <div className="bg-emerald-950/40 border border-emerald-500/20 rounded-xl p-3 text-xs text-emerald-200">
          Scale weights and body circumferences are hidden. Tracking is centered on workout frequency, strength habits, and pain recovery.
        </div>
      )}

      {/* Key Metric Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* Consistency */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Consistency</span>
          <div className="text-2xl font-black text-white mt-1">
            {consistency.consistencyScore ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {consistency.sessionsCompleted ?? 0} sessions completed
          </div>
        </div>

        {/* Weight Trend (Standard Mode Only) */}
        {!mindsetMode ? (
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
            <span className="text-[10px] uppercase font-semibold text-slate-400">7-Day Avg Weight</span>
            <div className="text-2xl font-black text-white mt-1">
              {weightAvg7d.length > 0
                ? `${weightAvg7d[weightAvg7d.length - 1].kg} kg`
                : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {weightAvg7d.length >= 2 ? `${weightAvg7d.length} check-ins recorded` : 'Needs 2+ check-ins'}
            </div>
          </div>
        ) : (
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
            <span className="text-[10px] uppercase font-semibold text-slate-400">Habit Focus</span>
            <div className="text-2xl font-black text-emerald-400 mt-1">
              Active
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Scale numbers concealed</div>
          </div>
        )}

        {/* Pain Trend */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 col-span-2 sm:col-span-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Latest Pain Level</span>
          <div className="text-2xl font-black text-white mt-1">
            {painTrend.length > 0
              ? `${painTrend[painTrend.length - 1].pain} / 10`
              : '0 / 10'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {painTrend.length > 0 ? (painTrend[painTrend.length - 1].pain <= 2 ? 'Low / stable' : 'Monitored') : 'No active flare'}
          </div>
        </div>
      </div>

      {/* Statements Feed */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
          Factual Observations
        </h4>
        <div className="space-y-2">
          {statements.length > 0 ? (
            statements.map((stmt, idx) => (
              <div
                key={idx}
                className="bg-slate-800/30 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-start gap-2"
              >
                <span className="text-emerald-400">✓</span>
                <span>{stmt}</span>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400">
              No trend data recorded yet. Complete check-ins and sessions to view objective patterns.
            </p>
          )}
        </div>
      </div>

      {/* Measurements Table (Standard Mode Only) */}
      {!mindsetMode && Object.keys(measurements).length > 0 && (
        <div className="pt-3 border-t border-slate-800">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Circumference Measurements (cm)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {Object.entries(measurements).map(([name, series]) => {
              const latest = series && series.length > 0 ? series[series.length - 1].cm : null;
              return (
                <div key={name} className="bg-slate-800/40 border border-slate-700/40 rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold capitalize">{name}</div>
                  <div className="text-sm font-bold text-white mt-0.5">{latest ? `${latest} cm` : '—'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
export default ProgressSummaryCard;
