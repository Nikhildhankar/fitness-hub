import React from 'react';

/**
 * SymptomTrendTimeline (REHAB-09, H5)
 *
 * Displays functional symptom trends over time:
 * - Pain check-in before/after ratings
 * - Acute flare-up milestones and suspected triggers
 * - Mandatory medical disclaimer
 * - Strictly ZERO recovery percentages
 */
export default function SymptomTrendTimeline({
  timeline = [],
  disclaimer = 'Tracking personal functional trends only. Does not constitute medical diagnosis or clinical recovery percentage.',
}) {
  // Aggregate statistics without recovery percentage
  const rehabLogs = timeline.filter(t => t.type === 'rehab_log');
  const flareUps = timeline.filter(t => t.type === 'flare_up');
  const painEvents = timeline.filter(t => t.type === 'pain_event');

  const logsWithPain = rehabLogs.filter(l => l.painBefore != null && l.painAfter != null);
  const avgBefore = logsWithPain.length > 0
    ? (logsWithPain.reduce((sum, l) => sum + l.painBefore, 0) / logsWithPain.length).toFixed(1)
    : null;
  const avgAfter = logsWithPain.length > 0
    ? (logsWithPain.reduce((sum, l) => sum + l.painAfter, 0) / logsWithPain.length).toFixed(1)
    : null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-violet-500/10 text-violet-400 border border-violet-500/20">
              Symptom Log
            </span>
            <span className="text-[11px] text-slate-500">REHAB-09</span>
          </div>
          <h3 className="text-lg font-bold text-white">
            Pain & Functional Trends
          </h3>
        </div>
      </div>

      {/* Mandatory Disclaimer (REHAB-09) */}
      <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-300 leading-relaxed mb-6">
        <div className="flex items-start gap-2">
          <span className="text-amber-400 font-bold">ℹ</span>
          <span>{disclaimer}</span>
        </div>
      </div>

      {/* High-Level Functional Trend Metrics (Zero Recovery %) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60">
          <span className="text-[11px] text-slate-400 block mb-0.5">Rehab Sessions</span>
          <span className="text-lg font-bold text-white">{rehabLogs.length}</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60">
          <span className="text-[11px] text-slate-400 block mb-0.5">Flare-Up Events</span>
          <span className="text-lg font-bold text-amber-400">{flareUps.length}</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60">
          <span className="text-[11px] text-slate-400 block mb-0.5">Avg Pain Before</span>
          <span className="text-lg font-bold text-slate-200">{avgBefore ? `${avgBefore}/10` : '—'}</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60">
          <span className="text-[11px] text-slate-400 block mb-0.5">Avg Pain After</span>
          <span className="text-lg font-bold text-emerald-400">{avgAfter ? `${avgAfter}/10` : '—'}</span>
        </div>
      </div>

      {/* Timeline List */}
      {timeline.length === 0 ? (
        <div className="text-center py-8 px-4 rounded-2xl bg-slate-800/40 border border-slate-800 text-xs text-slate-500">
          No symptom entries or check-ins logged yet.
        </div>
      ) : (
        <div className="space-y-3 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-800">
          {timeline.map((item, idx) => {
            if (item.type === 'flare_up') {
              return (
                <div key={item.id || idx} className="relative pl-8">
                  <div className="absolute left-2 top-3 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-900" />
                  <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500 text-white">
                          Flare-Up
                        </span>
                        <span className="text-xs font-semibold text-rose-200">Acute Symptom Spike</span>
                      </div>
                      <span className="text-[11px] text-slate-400">{item.date}</span>
                    </div>

                    {item.suspectedTriggers && item.suspectedTriggers.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="text-[11px] text-slate-400">Triggers:</span>
                        {item.suspectedTriggers.map((trig, tIdx) => (
                          <span
                            key={tIdx}
                            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20 uppercase tracking-wide"
                          >
                            {trig}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.note && (
                      <p className="text-xs text-slate-300 italic pt-1 border-t border-rose-500/10">
                        &ldquo;{item.note}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              );
            }

            if (item.type === 'pain_event') {
              return (
                <div key={item.id || idx} className="relative pl-8">
                  <div className="absolute left-2 top-3 w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-slate-900" />
                  <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        Pain Check-In: {item.region || 'General'}
                      </span>
                      <span className="text-[11px] text-slate-400">{item.date}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-300">
                      <span>Pain: <strong className="text-amber-400 font-bold">{item.pain}/10</strong></span>
                      {item.guidanceShown && (
                        <span className="text-[11px] text-slate-400 capitalize">
                          Action: {item.guidanceShown}
                        </span>
                      )}
                    </div>
                    {item.note && (
                      <p className="text-xs text-slate-400 italic pt-1">
                        &ldquo;{item.note}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              );
            }

            // Standard rehab log
            const improved = item.painChange != null && item.painChange < 0;
            const worsened = item.painChange != null && item.painChange > 0;

            return (
              <div key={item.id || idx} className="relative pl-8">
                <div
                  className={`absolute left-2 top-3 w-3.5 h-3.5 rounded-full border-2 border-slate-900 ${
                    worsened ? 'bg-amber-500' : improved ? 'bg-emerald-500' : 'bg-indigo-500'
                  }`}
                />
                <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-white">
                      Rehab Session Logged
                    </span>
                    <span className="text-[11px] text-slate-400">{item.date}</span>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Before:</span>
                      <strong className="text-slate-200">
                        {item.painBefore != null ? `${item.painBefore}/10` : '—'}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">After:</span>
                      <strong className="text-slate-200">
                        {item.painAfter != null ? `${item.painAfter}/10` : '—'}
                      </strong>
                    </div>
                    {item.painChange != null && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          improved
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : worsened
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {item.painChange > 0 ? `+${item.painChange}` : item.painChange}
                      </span>
                    )}
                  </div>

                  {item.completedItemsCount != null && (
                    <div className="text-[11px] text-slate-400">
                      Completed: {item.completedItemsCount} exercises
                    </div>
                  )}

                  {item.note && (
                    <p className="text-xs text-slate-300 italic pt-1 border-t border-slate-700/40">
                      &ldquo;{item.note}&rdquo;
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
