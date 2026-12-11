import React, { useState } from 'react';

/**
 * FlareUpModal (REHAB-05, REHAB-07, Algorithm 5.2)
 *
 * Emergency triage modal for acute flare-ups:
 * - One-tap phase step-back and volume halving
 * - Captures suspected triggers: ['exercise', 'load', 'sleep', 'stress', 'other']
 * - Red flag screening with immediate escalation to emergency care guidance
 */
export default function FlareUpModal({
  isOpen,
  onClose,
  plan,
  onSubmitFlareUp,
  availableExercises = []
}) {
  const [suspectedTriggers, setSuspectedTriggers] = useState([]);
  const [triggerExerciseId, setTriggerExerciseId] = useState('');
  const [note, setNote] = useState('');
  const [redFlagsChecked, setRedFlagsChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const triggerOptions = [
    {
      id: 'exercise',
      label: 'Specific Exercise',
      desc: 'Aggravated by a particular movement or technique'
    },
    {
      id: 'load',
      label: 'Training Load / Volume',
      desc: 'Heavy weight, extra sets, or rapid progression'
    },
    { id: 'sleep', label: 'Poor Sleep', desc: 'Insufficient recovery or restless nights' },
    { id: 'stress', label: 'High Stress', desc: 'Work, life stress, or systemic fatigue' },
    { id: 'other', label: 'Other', desc: 'Cold weather, awkward posture, travel, etc.' }
  ];

  const handleToggleTrigger = (triggerId) => {
    setSuspectedTriggers((prev) =>
      prev.includes(triggerId) ? prev.filter((t) => t !== triggerId) : [...prev, triggerId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await onSubmitFlareUp({
        injuryId: plan?.injuryId,
        suspectedTriggers,
        triggerExerciseId: triggerExerciseId || null,
        note: note.trim() || undefined,
        redFlagsReported: redFlagsChecked
      });
      setResult(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit flare-up report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDone = () => {
    setResult(null);
    setSuspectedTriggers([]);
    setTriggerExerciseId('');
    setNote('');
    setRedFlagsChecked(false);
    onClose();
  };

  return (
    <div
      className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flareup-modal-title"
    >
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
        {/* Results Screen */}
        {result ? (
          <div>
            {result.redFlagTriggered ? (
              <div className="fh-still space-y-4">
                <div className="fh-still p-5 rounded-2xl bg-rose-50 border-2 border-rose-400 text-rose-950">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-3 h-3 rounded-full bg-rose-600" />
                    <h3 className="font-extrabold text-rose-900 text-base">
                      URGENT MEDICAL NOTICE (Red Flag)
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-rose-800 font-medium">
                    {result.guidance}
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest">
                    Emergency Care Criteria:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-stone-700">
                    {(result.careCriteria || []).map((crit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-rose-600 font-bold">•</span>
                        <span>{crit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-stone-200 text-xs text-stone-700">
                  <span className="font-bold text-stone-900 block mb-0.5">
                    Emergency Contact Numbers:
                  </span>
                  <span>
                    • General Emergency / Ambulance: <strong>112</strong> or <strong>108</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleDone}
                  className="w-full py-3.5 rounded-full text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition shadow-md"
                >
                  I Understand — View Emergency Care Plan
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950">
                  <h3 className="font-extrabold text-amber-950 text-base mb-1">
                    Flare-Up Plan Activated
                  </h3>
                  <p className="text-xs text-amber-900 leading-relaxed">{result.guidance}</p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-stone-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-stone-700">
                    <span>Phase Adjustment:</span>
                    <span className="font-bold text-stone-900">
                      {result.stepBack?.from !== result.stepBack?.to
                        ? 'Stepped back 1 phase'
                        : 'Held at Phase 1 (Conservative)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-700">
                    <span>Session Volume:</span>
                    <span className="font-bold text-emerald-700">Halved (50% reduction)</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest mb-2">
                    Care Criteria & Next Steps:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-stone-700">
                    {(result.careCriteria || []).map((c, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold">✓</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handleDone}
                  className="w-full py-3.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] transition shadow-md"
                >
                  Return to Dashboard
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Input Form */
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="badge-skip text-[10px]">One-Tap Triage</span>
                <h3
                  id="flareup-modal-title"
                  className="text-xl font-extrabold text-stone-900 mt-1.5"
                >
                  Report Acute Flare-Up
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-stone-400 hover:text-stone-900 transition p-1"
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Tapping flare-up will immediately reduce upcoming training volume by{' '}
              <strong className="text-stone-900">50%</strong> and step your rehab program back one
              phase to let sensitive tissues de-threaten.
            </p>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-800 text-xs">
                {errorMsg}
              </div>
            )}

            {/* Red Flag Screening (Rule 3: Safety UI stays still) */}
            <div className="fh-still p-4 rounded-2xl bg-rose-50 border-2 border-rose-200">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={redFlagsChecked}
                  onChange={(e) => setRedFlagsChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-rose-600 bg-white border-rose-400 focus:ring-rose-500"
                />
                <div className="text-xs text-stone-800">
                  <span className="font-bold text-rose-900 block mb-0.5">
                    Check if you have any severe red flags:
                  </span>
                  <span className="text-stone-600 block text-[11px] leading-snug">
                    Numbness in groin/saddle area, loss of bowel/bladder control, inability to bear
                    weight, unexplained fever, or radiating chest tightness.
                  </span>
                </div>
              </label>
            </div>

            {/* Suspected Triggers */}
            <div>
              <label className="block text-[10px] font-mono font-bold text-stone-500 mb-2 uppercase tracking-widest">
                Suspected Triggers (Optional)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {triggerOptions.map((opt) => {
                  const active = suspectedTriggers.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleTrigger(opt.id)}
                      className={`text-left p-3 rounded-2xl border-2 text-xs transition ${
                        active
                          ? 'bg-rose-50 border-rose-500 text-rose-950 font-semibold shadow-sm'
                          : 'bg-[#FAF8F5] border-stone-200 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      <div className="font-bold">{opt.label}</div>
                      <div className="text-[10px] text-stone-500 leading-tight mt-0.5">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trigger Exercise Selector */}
            {availableExercises.length > 0 && (
              <div>
                <label className="block text-[10px] font-mono font-bold text-stone-500 mb-1.5 uppercase tracking-widest">
                  Trigger Exercise (If known)
                </label>
                <select
                  value={triggerExerciseId}
                  onChange={(e) => setTriggerExerciseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 focus:outline-none focus:border-stone-900"
                >
                  <option value="">Select exercise...</option>
                  {availableExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-[10px] font-mono font-bold text-stone-500 mb-1.5 uppercase tracking-widest">
                Context / Notes (Optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe when the sharp pain occurred, what you felt, etc."
                rows={2}
                maxLength={500}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
              />
            </div>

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
                className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition shadow-md"
              >
                {isSubmitting ? 'Recording Flare-Up...' : 'Confirm Flare-Up'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
