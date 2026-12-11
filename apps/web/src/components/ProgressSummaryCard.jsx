import React from 'react';
import { CountUp, Stagger } from '../lib/animations.jsx';

/**
 * Objective Progress Summary Card ("Is it working?").
 * (PRD P5, P6, PROG-04)
 *
 * @param {Object} props
 * @param {Object} props.summary - { dataSufficient, weightAvg7d, measurements, consistency, painTrend, statements }
 * @param {boolean} [props.mindsetMode=false]
 * @param {Function} [props.onToggleMindsetMode]
 */
export function ProgressSummaryCard({ summary, mindsetMode = false, onToggleMindsetMode }) {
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
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl space-y-6 text-stone-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase tracking-widest">
            Objective Trends
          </span>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">Is It Working?</h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
            Objective numbers and habits only — zero automated judgment of physique or photos.
          </p>
        </div>

        {onToggleMindsetMode && (
          <button
            type="button"
            onClick={onToggleMindsetMode}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
              mindsetMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'
            }`}
          >
            🌱 Mindset Mode: {mindsetMode ? 'Active' : 'Off'}
          </button>
        )}
      </div>

      {/* Mindset Mode Notice */}
      {mindsetMode && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs font-medium text-emerald-900 leading-relaxed">
          Scale weights and body circumferences are hidden. Tracking is centered on workout
          frequency, strength habits, and pain recovery.
        </div>
      )}

      {/* Key Metric Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* Consistency */}
        <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4">
          <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-stone-500">
            Consistency
          </span>
          <div className="text-3xl font-extrabold text-stone-900 mt-1">
            <CountUp
              value={consistency.consistencyScore ?? 0}
              format={(n) => `${Math.round(n)}%`}
            />
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 font-medium">
            <CountUp value={consistency.sessionsCompleted ?? 0} /> sessions completed
          </div>
        </div>

        {/* Weight Trend (Standard Mode Only) */}
        {!mindsetMode ? (
          <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-stone-500">
              7-Day Avg Weight
            </span>
            <div className="text-3xl font-extrabold text-stone-900 mt-1">
              {weightAvg7d.length > 0 ? (
                <CountUp
                  value={weightAvg7d[weightAvg7d.length - 1].kg}
                  format={(n) => `${n.toFixed(1)} kg`}
                />
              ) : (
                '—'
              )}
            </div>
            <div className="text-[11px] text-stone-500 mt-0.5 font-medium">
              {weightAvg7d.length >= 2
                ? `${weightAvg7d.length} check-ins recorded`
                : 'Needs 2+ check-ins'}
            </div>
          </div>
        ) : (
          <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-stone-500">
              Habit Focus
            </span>
            <div className="text-3xl font-extrabold text-emerald-700 mt-1">Active</div>
            <div className="text-[11px] text-stone-500 mt-0.5 font-medium">
              Scale numbers concealed
            </div>
          </div>
        )}

        {/* Pain Trend */}
        <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4 col-span-2 sm:col-span-1">
          <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-stone-500">
            Latest Pain Level
          </span>
          <div className="text-3xl font-extrabold text-[#D95338] mt-1">
            {painTrend.length > 0 ? `${painTrend[painTrend.length - 1].pain} / 10` : '0 / 10'}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 font-medium">
            {painTrend.length > 0
              ? painTrend[painTrend.length - 1].pain <= 2
                ? 'Low / stable'
                : 'Monitored'
              : 'No active flare'}
          </div>
        </div>
      </div>

      {/* Statements Feed */}
      <div>
        <h4 className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2.5">
          Factual Observations
        </h4>
        <Stagger className="space-y-2">
          {statements.length > 0 ? (
            statements.map((stmt, idx) => (
              <div
                key={idx}
                className="bg-[#FAF8F5] border border-stone-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-stone-800 flex items-start gap-2.5"
              >
                <span className="text-emerald-600 font-bold">✓</span>
                <span>{stmt}</span>
              </div>
            ))
          ) : (
            <p className="text-xs text-stone-500 italic">
              No trend data recorded yet. Complete check-ins and sessions to view objective
              patterns.
            </p>
          )}
        </Stagger>
      </div>

      {/* Measurements Table (Standard Mode Only) */}
      {!mindsetMode && Object.keys(measurements).length > 0 && (
        <div className="pt-3 border-t border-stone-100">
          <h4 className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2">
            Circumference Measurements (cm)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {Object.entries(measurements).map(([name, series]) => {
              const latest = series && series.length > 0 ? series[series.length - 1].cm : null;
              return (
                <div key={name} className="bg-[#FAF8F5] border border-stone-200 rounded-xl p-3">
                  <div className="text-[10px] text-stone-500 uppercase font-mono font-bold capitalize">
                    {name}
                  </div>
                  <div className="text-sm font-extrabold text-stone-900 mt-0.5">
                    {latest ? `${latest} cm` : '—'}
                  </div>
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
