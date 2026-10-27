import React, { useState } from 'react';

/**
 * ClinicianProtocolModal (REHAB-11, H7)
 *
 * User-entered external clinician / physio / surgeon protocol.
 * Inviolable: stored encrypted with user DEK and treated as read-only.
 * The AI and rules engine never alter clinician prescriptions.
 */
export default function ClinicianProtocolModal({
  isOpen,
  onClose,
  injury,
  onSubmit,
}) {
  const [clinicianName, setClinicianName] = useState('');
  const [protocolText, setProtocolText] = useState('');
  const [currentStage, setCurrentStage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!protocolText.trim()) {
      setErrorMsg('Protocol details / prescription text is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await onSubmit({
        injuryId: injury?.id,
        clinicianName: clinicianName.trim() || undefined,
        protocolText: protocolText.trim(),
        currentStage: currentStage.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save clinician protocol.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clinician-protocol-title"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Inviolable Protocol
            </span>
            <h3 id="clinician-protocol-title" className="text-lg font-bold text-white mt-1">
              Add Clinician-Prescribed Protocol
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

        {/* Inviolability & Privacy Notice */}
        <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-700/40 text-xs text-indigo-200 mb-5 leading-relaxed">
          <strong className="text-white block font-semibold mb-1">
            Strict Clinician Protection (REHAB-11)
          </strong>
          This protocol will be stored encrypted at rest using your personal encryption key.
          The app and AI treat this prescription as <strong>read-only and inviolable</strong> — it will never be modified or replaced by automated rules.
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Clinician / Clinic Name (Optional)
            </label>
            <input
              type="text"
              value={clinicianName}
              onChange={(e) => setClinicianName(e.target.value)}
              placeholder="e.g. Dr. Sarah Chen, PT, OCS"
              maxLength={120}
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Current Stage / Restrictions (Optional)
            </label>
            <input
              type="text"
              value={currentStage}
              onChange={(e) => setCurrentStage(e.target.value)}
              placeholder="e.g. Post-op Week 6: Weight-bearing as tolerated, no squats past 60°"
              maxLength={200}
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Prescription Instructions / Exercises <span className="text-rose-400">*</span>
            </label>
            <textarea
              required
              value={protocolText}
              onChange={(e) => setProtocolText(e.target.value)}
              placeholder="Enter exact exercises, sets, reps, ranges of motion, and restrictions prescribed by your clinician..."
              rows={6}
              maxLength={8000}
              className="w-full px-3 py-2.5 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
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
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition shadow-lg shadow-emerald-600/20"
            >
              {isSubmitting ? 'Encrypting & Saving...' : 'Save Inviolable Protocol'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
