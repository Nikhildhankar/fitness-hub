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
  availableExercises = [],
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
    { id: 'exercise', label: 'Specific Exercise', desc: 'Aggravated by a particular movement or technique' },
    { id: 'load', label: 'Training Load / Volume', desc: 'Heavy weight, extra sets, or rapid progression' },
    { id: 'sleep', label: 'Poor Sleep', desc: 'Insufficient recovery or restless nights' },
    { id: 'stress', label: 'High Stress', desc: 'Work, life stress, or systemic fatigue' },
    { id: 'other', label: 'Other', desc: 'Cold weather, awkward posture, travel, etc.' },
  ];

  const handleToggleTrigger = (triggerId) => {
    setSuspectedTriggers(prev =>
      prev.includes(triggerId)
        ? prev.filter(t => t !== triggerId)
        : [...prev, triggerId]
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
        redFlagsReported: redFlagsChecked,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flareup-modal-title"
    >
      <div className="bg-slate-900 border border-rose-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
        {/* Results Screen */}
        {result ? (
          <div>
            {result.redFlagTriggered ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-600/50 text-rose-200">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                    <h3 className="font-bold text-white text-base">URGENT MEDICAL NOTICE (Red Flag)</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-rose-100 font-medium">
                    {result.guidance}
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Emergency Care Criteria:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-400">
                    {(result.careCriteria || []).map((crit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-rose-400 font-bold">•</span>
                        <span>{crit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-300">
                  <span className="font-semibold text-white block mb-0.5">Emergency Contact Numbers:</span>
                  <span>• General Emergency / Ambulance: <strong>112</strong> or <strong>108</strong></span>
                </div>

                <button
                  type="button"
                  onClick={handleDone}
                  className="w-full py-3 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 transition shadow-lg shadow-rose-600/30"
                >
                  I Understand — View Emergency Care Plan
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-600/30 text-amber-200">
                  <h3 className="font-bold text-white text-base mb-1">Flare-Up Plan Activated</h3>
                  <p className="text-xs text-amber-100/90 leading-relaxed">
                    {result.guidance}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Phase Adjustment:</span>
                    <span className="font-semibold text-white">
                      {result.stepBack?.from !== result.stepBack?.to ? 'Stepped back 1 phase' : 'Held at Phase 1 (Conservative)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Session Volume:</span>
                    <span className="font-semibold text-emerald-400">Halved (50% reduction)</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                    Care Criteria & Next Steps:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-400">
                    {(result.careCriteria || []).map((c, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-400 font-bold">✓</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handleDone}
                  className="w-full py-3 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20"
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
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  One-Tap Triage
                </span>
                <h3 id="flareup-modal-title" className="text-lg font-bold text-white mt-1">
                  Report Acute Flare-Up
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white transition p-1"
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Tapping flare-up will immediately reduce upcoming training volume by <strong>50%</strong> and step your rehab program back one phase to let sensitive tissues de-threaten.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {errorMsg}
              </div>
            )}

            {/* Red Flag Screening */}
            <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={redFlagsChecked}
                  onChange={(e) => setRedFlagsChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-rose-600 bg-slate-900 border-rose-700/60 focus:ring-rose-500"
                />
                <div className="text-xs text-slate-200">
                  <span className="font-semibold text-rose-300 block mb-0.5">
                    Check if you have any severe red flags:
                  </span>
                  <span className="text-slate-400 block text-[11px] leading-snug">
                    Numbness in groin/saddle area, loss of bowel/bladder control, inability to bear weight, unexplained fever, or radiating chest tightness.
                  </span>
                </div>
              </label>
            </div>

            {/* Suspected Triggers */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
                Suspected Triggers (Optional)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {triggerOptions.map(opt => {
                  const active = suspectedTriggers.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleTrigger(opt.id)}
                      className={`text-left p-2.5 rounded-xl border text-xs transition ${
                        active
                          ? 'bg-rose-500/20 border-rose-500/50 text-white shadow-sm'
                          : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trigger Exercise Selector */}
            {availableExercises.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Trigger Exercise (If known)
                </label>
                <select
                  value={triggerExerciseId}
                  onChange={(e) => setTriggerExerciseId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="">Select exercise...</option>
                  {availableExercises.map(ex => (
                    <option key={ex.id} value={ex.id}>{ex.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Context / Notes (Optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe when the sharp pain occurred, what you felt, etc."
                rows={2}
                maxLength={500}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 transition shadow-lg shadow-rose-600/30"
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
