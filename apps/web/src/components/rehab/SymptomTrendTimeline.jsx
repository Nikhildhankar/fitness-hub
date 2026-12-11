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
  disclaimer = 'Tracking personal functional trends only. Does not constitute medical diagnosis or clinical recovery percentage.'
}) {
  // Aggregate statistics without recovery percentage
  const rehabLogs = timeline.filter((t) => t.type === 'rehab_log');
  const flareUps = timeline.filter((t) => t.type === 'flare_up');
  const painEvents = timeline.filter((t) => t.type === 'pain_event');

  const logsWithPain = rehabLogs.filter((l) => l.painBefore != null && l.painAfter != null);
  const avgBefore =
    logsWithPain.length > 0
      ? (logsWithPain.reduce((sum, l) => sum + l.painBefore, 0) / logsWithPain.length).toFixed(1)
      : null;
  const avgAfter =
    logsWithPain.length > 0
      ? (logsWithPain.reduce((sum, l) => sum + l.painAfter, 0) / logsWithPain.length).toFixed(1)
      : null;

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl text-stone-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge-modify">Symptom Log</span>
            <span className="text-[10px] font-mono font-bold text-stone-400">REHAB-09</span>
          </div>
          <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
            Pain & Functional Trends
          </h3>
        </div>
      </div>

      {/* Mandatory Disclaimer (REHAB-09) */}
      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-stone-800 leading-relaxed mb-6">
        <div className="flex items-start gap-2.5">
          <span className="w-4 h-4 rounded-full bg-amber-200 text-amber-900 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
            i
          </span>
          <span>{disclaimer}</span>
        </div>
      </div>

      {/* High-Level Functional Trend Metrics (Zero Recovery %) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 block mb-1">
            Rehab Sessions
          </span>
          <span className="text-2xl font-extrabold text-stone-900">{rehabLogs.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 block mb-1">
            Flare-Up Events
          </span>
          <span className="text-2xl font-extrabold text-[#D95338]">{flareUps.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 block mb-1">
            Avg Pain Before
          </span>
          <span className="text-2xl font-extrabold text-stone-700">
            {avgBefore ? `${avgBefore}/10` : '—'}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 block mb-1">
            Avg Pain After
          </span>
          <span className="text-2xl font-extrabold text-emerald-700">
            {avgAfter ? `${avgAfter}/10` : '—'}
          </span>
        </div>
      </div>

      {/* Timeline List */}
      {timeline.length === 0 ? (
        <div className="text-center py-8 px-4 rounded-2xl bg-[#FAF8F5] border-2 border-dashed border-stone-200 text-xs text-stone-500">
          No symptom entries or check-ins logged yet.
        </div>
      ) : (
        <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-stone-200">
          {timeline.map((item, idx) => {
            if (item.type === 'flare_up') {
              return (
                <div key={item.id || idx} className="relative pl-8">
                  <div className="absolute left-2 top-3 w-3.5 h-3.5 rounded-full bg-[#D95338] border-2 border-white shadow-xs" />
                  <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        <span className="badge-skip">Flare-Up</span>
                        <span className="text-xs font-bold text-rose-900">Acute Symptom Spike</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-stone-400">
                        {item.date}
                      </span>
                    </div>

                    {item.suspectedTriggers && item.suspectedTriggers.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="text-[11px] font-bold text-stone-600">Triggers:</span>
                        {item.suspectedTriggers.map((trig, tIdx) => (
                          <span
                            key={tIdx}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-rose-800 border border-rose-200 uppercase tracking-wide"
                          >
                            {trig}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.note && (
                      <p className="text-xs text-stone-700 italic pt-1 border-t border-rose-100">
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
                  <div className="absolute left-2 top-3 w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white shadow-xs" />
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-900">
                        Pain Check-In: {item.region || 'General'}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-stone-400">
                        {item.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-700">
                      <span>
                        Pain: <strong className="text-amber-700 font-bold">{item.pain}/10</strong>
                      </span>
                      {item.guidanceShown && (
                        <span className="text-[11px] text-stone-500 capitalize">
                          Action: {item.guidanceShown}
                        </span>
                      )}
                    </div>
                    {item.note && (
                      <p className="text-xs text-stone-600 italic pt-1">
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
                  className={`absolute left-2 top-3 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs ${
                    worsened ? 'bg-amber-500' : improved ? 'bg-emerald-500' : 'bg-stone-900'
                  }`}
                />
                <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-stone-900">
                      Rehab Session Logged
                    </span>
                    <span className="text-[11px] font-mono font-bold text-stone-400">
                      {item.date}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-stone-500 font-medium">Before:</span>
                      <strong className="text-stone-900 font-bold">
                        {item.painBefore != null ? `${item.painBefore}/10` : '—'}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-stone-500 font-medium">After:</span>
                      <strong className="text-stone-900 font-bold">
                        {item.painAfter != null ? `${item.painAfter}/10` : '—'}
                      </strong>
                    </div>
                    {item.painChange != null && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          improved
                            ? 'badge-allow'
                            : worsened
                              ? 'badge-warn'
                              : 'bg-stone-200 text-stone-800'
                        }`}
                      >
                        {item.painChange > 0 ? `+${item.painChange}` : item.painChange}
                      </span>
                    )}
                  </div>

                  {item.completedItemsCount != null && (
                    <div className="text-[11px] text-stone-500 font-mono">
                      Completed: {item.completedItemsCount} exercises
                    </div>
                  )}

                  {item.note && (
                    <p className="text-xs text-stone-600 italic pt-1 border-t border-stone-200">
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
