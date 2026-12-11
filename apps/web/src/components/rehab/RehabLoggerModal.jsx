import React, { useState, useEffect } from 'react';

/**
 * RehabLoggerModal (REHAB-02, REHAB-08, Algorithm 5.2)
 *
 * Interactive daily rehab session logger capturing completed items,
 * pain ratings before and after (0-10), exercise-specific stop cues,
 * and presenting step-back notices if pain breaches thresholds.
 */
export default function RehabLoggerModal({ isOpen, onClose, todayData, onSubmitLog }) {
  const [completedMap, setCompletedMap] = useState({});
  const [itemNotes, setItemNotes] = useState({});
  const [painBefore, setPainBefore] = useState(2);
  const [painAfter, setPainAfter] = useState(2);
  const [sessionNote, setSessionNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultData, setResultData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const items = todayData?.items || [];
  const stopThreshold = todayData?.stopThreshold || { pain_max: 3 };

  useEffect(() => {
    if (isOpen) {
      // Initialize completed map
      const initialCompleted = {};
      const initialNotes = {};
      items.forEach((item) => {
        initialCompleted[item.exercise?.id || item.exerciseId] = true;
        initialNotes[item.exercise?.id || item.exerciseId] = '';
      });
      setCompletedMap(initialCompleted);
      setItemNotes(initialNotes);
      setPainBefore(2);
      setPainAfter(2);
      setSessionNote('');
      setResultData(null);
      setErrorMsg('');
    }
  }, [isOpen, todayData]);

  if (!isOpen) return null;

  const toggleItemDone = (exerciseId) => {
    setCompletedMap((prev) => ({
      ...prev,
      [exerciseId]: !prev[exerciseId]
    }));
  };

  const setItemNote = (exerciseId, note) => {
    setItemNotes((prev) => ({
      ...prev,
      [exerciseId]: note
    }));
  };

  const getPainColor = (val) => {
    if (val <= 2) return 'text-emerald-700 bg-emerald-50 border-emerald-300';
    if (val <= 4) return 'text-amber-800 bg-amber-50 border-amber-300';
    if (val <= 6) return 'text-orange-800 bg-orange-50 border-orange-300';
    return 'text-rose-800 bg-rose-50 border-rose-300';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const clientId = crypto.randomUUID
        ? crypto.randomUUID()
        : 'c1111111-1111-1111-1111-111111111111';

      const completedItems = items.map((item) => {
        const id = item.exercise?.id || item.exerciseId;
        return {
          exerciseId: id,
          done: Boolean(completedMap[id]),
          note: itemNotes[id] ? itemNotes[id].slice(0, 300) : undefined
        };
      });

      const res = await onSubmitLog({
        clientId,
        onDate: todayStr,
        completedItems,
        painBefore: Number(painBefore),
        painAfter: Number(painAfter),
        note: sessionNote.trim() || undefined
      });

      setResultData(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit rehab log. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-md overflow-y-auto">
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-xl w-full p-6 sm:p-8 shadow-2xl relative my-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="badge-modify text-[10px]">Daily Rehab Logger</span>
              <span className="text-xs font-mono font-medium text-stone-500">
                {todayData?.phaseName || 'Current Routine'}
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
              Log Rehab & Pain Check-in
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-900 transition"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Post-submission result view */}
        {resultData ? (
          <div className="space-y-5 py-2">
            {resultData.stepBack ? (
              <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950">
                <div className="flex items-center gap-2.5 text-amber-900 font-bold mb-2">
                  <svg
                    className="w-6 h-6 flex-shrink-0 text-amber-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                  <span>Safety Step-Back Activated (Algorithm 5.2)</span>
                </div>
                <p className="text-xs leading-relaxed mb-3 text-stone-700">
                  {resultData.message ||
                    'Pain exceeded threshold in consecutive sessions. The system has automatically stepped back one phase to protect healing tissue.'}
                </p>
                <p className="text-xs text-amber-900 font-bold">
                  Focus on pain-free unloaded motor control until symptoms settle.
                </p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950">
                <div className="flex items-center gap-2.5 text-emerald-800 font-bold mb-2">
                  <svg
                    className="w-6 h-6 flex-shrink-0 text-emerald-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  <span>Session Successfully Logged</span>
                </div>
                <p className="text-xs leading-relaxed text-stone-700">
                  Your symptoms were within the safe tolerance band. Consistent daily dosing
                  promotes collagen synthesis and neuromuscular recovery.
                </p>
              </div>
            )}

            {/* Criteria Progress */}
            {Array.isArray(resultData.criteriaProgress) &&
              resultData.criteriaProgress.length > 0 && (
                <div className="bg-[#FAF8F5] border-2 border-stone-200 rounded-2xl p-4">
                  <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-3">
                    Updated Phase Criteria
                  </h4>
                  <ul className="space-y-2 text-xs">
                    {resultData.criteriaProgress.map((crit, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-stone-200"
                      >
                        <span
                          className={crit.met ? 'text-stone-900 font-semibold' : 'text-stone-500'}
                        >
                          {crit.label}
                        </span>
                        {crit.met ? (
                          <span className="text-emerald-700 font-bold">Satisfied</span>
                        ) : (
                          <span className="text-stone-400 font-medium">In Progress</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3.5 rounded-full text-xs font-bold text-white bg-stone-950 hover:bg-stone-800 transition shadow-md"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Safety Notice */}
            <div className="bg-[#FAF8F5] border-2 border-stone-200 rounded-2xl p-3.5 flex items-start gap-2.5">
              <svg
                className="w-4 h-4 text-[#D95338] flex-shrink-0 mt-0.5"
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
              <p className="text-xs text-stone-600 leading-relaxed">
                {todayData?.notice ||
                  'Stop any movement immediately if pain rises above your threshold or sharp radiating sensations occur.'}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-800 text-xs">
                {errorMsg}
              </div>
            )}

            {/* Pain Ratings (Before and After) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Pain Before */}
              <div className="bg-[#FAF8F5] border-2 border-stone-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
                    Pain Before Session
                  </label>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getPainColor(painBefore)}`}
                  >
                    {painBefore} / 10
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={painBefore}
                  onChange={(e) => setPainBefore(Number(e.target.value))}
                  className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-[#D95338]"
                />
                <div className="flex justify-between text-[10px] text-stone-400 font-mono mt-1">
                  <span>0 None</span>
                  <span>5 Moderate</span>
                  <span>10 Severe</span>
                </div>
              </div>

              {/* Pain After */}
              <div className="bg-[#FAF8F5] border-2 border-stone-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
                    Pain After Session
                  </label>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getPainColor(painAfter)}`}
                  >
                    {painAfter} / 10
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={painAfter}
                  onChange={(e) => setPainAfter(Number(e.target.value))}
                  className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-[#D95338]"
                />
                <div className="flex justify-between text-[10px] text-stone-400 font-mono mt-1">
                  <span>0 None</span>
                  <span>5 Moderate</span>
                  <span>10 Severe</span>
                </div>
              </div>
            </div>

            {/* Prescribed Rehab Items */}
            <div>
              <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-2.5">
                Prescribed Exercises & Dosing
              </h4>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {items.map((item, idx) => {
                  const exId = item.exercise?.id || item.exerciseId;
                  const isDone = Boolean(completedMap[exId]);

                  return (
                    <div
                      key={exId || idx}
                      className={`p-3.5 rounded-2xl border-2 transition ${
                        isDone
                          ? 'bg-white border-stone-900 shadow-sm'
                          : 'bg-[#FAF8F5] border-stone-200 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-3 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => toggleItemDone(exId)}
                            className="mt-1 w-4 h-4 rounded text-[#D95338] bg-white border-stone-300 focus:ring-[#D95338]"
                          />
                          <div>
                            <p className="text-sm font-bold text-stone-900">
                              {item.exercise?.name || 'Rehab Movement'}
                            </p>
                            <p className="text-xs text-[#D95338] font-mono font-medium mt-0.5">
                              {item.dose?.sets ? `${item.dose.sets} sets` : ''}{' '}
                              {item.dose?.reps ? `× ${item.dose.reps} reps` : ''}{' '}
                              {item.dose?.hold_s ? `× ${item.dose.hold_s}s hold` : ''}{' '}
                              {item.dose?.rest_s ? `(${item.dose.rest_s}s rest)` : ''}
                            </p>
                            {Array.isArray(item.cues) && item.cues.length > 0 && (
                              <p className="text-[11px] text-stone-500 mt-1 italic">
                                Cue: {item.cues[0]}
                              </p>
                            )}
                          </div>
                        </label>
                        <span className="badge-allow text-[10px]">{item.kind || 'rehab'}</span>
                      </div>

                      {/* Per-item note input */}
                      {isDone && (
                        <div className="mt-2.5 pt-2 border-t border-stone-100">
                          <input
                            type="text"
                            value={itemNotes[exId] || ''}
                            onChange={(e) => setItemNote(exId, e.target.value)}
                            placeholder="Exercise note (e.g. good stability, slight tightness)"
                            maxLength={300}
                            className="w-full px-3 py-1.5 text-xs rounded-xl bg-[#FAF8F5] border border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Session Notes */}
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5">
                Session Notes (Envelope Encrypted)
              </label>
              <textarea
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                placeholder="Overall notes on swelling, mobility sensations, or recovery feeling..."
                rows={2}
                maxLength={500}
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
              />
            </div>

            {/* Submit Row */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-full text-xs font-semibold text-stone-500 hover:text-stone-900 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 transition shadow-md flex items-center gap-2"
              >
                {isSubmitting ? 'Submitting...' : 'Save Rehab Log'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
