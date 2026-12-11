import React, { useState } from 'react';

/**
 * ClinicianProtocolModal (REHAB-11, H7)
 *
 * User-entered external clinician / physio / surgeon protocol.
 * Inviolable: stored encrypted with user DEK and treated as read-only.
 * The rules engine never alters clinician prescriptions.
 */
export default function ClinicianProtocolModal({
  isOpen,
  onClose,
  injury,
  onSubmit,
  onSaveProtocol,
  initialClinicianName = '',
  initialProtocolText = ''
}) {
  const [clinicianName, setClinicianName] = useState(initialClinicianName);
  const [protocolText, setProtocolText] = useState(initialProtocolText);
  const [currentStage, setCurrentStage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Sync initial values when modal opens
  React.useEffect(() => {
    if (isOpen) {
      if (initialClinicianName) setClinicianName(initialClinicianName);
      if (initialProtocolText) setProtocolText(initialProtocolText);
    }
  }, [isOpen, initialClinicianName, initialProtocolText]);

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
      const saveFn = onSubmit || onSaveProtocol;
      if (saveFn) {
        await saveFn({
          injuryId: injury?.id,
          clinicianName: clinicianName.trim() || undefined,
          protocolText: protocolText.trim(),
          currentStage: currentStage.trim() || undefined
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save clinician protocol.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clinician-protocol-title"
    >
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="badge-allow text-[10px]">Inviolable Protocol</span>
            <h3
              id="clinician-protocol-title"
              className="text-xl font-extrabold text-stone-900 mt-1.5"
            >
              Add Clinician-Prescribed Protocol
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

        {/* Inviolability & Privacy Notice */}
        <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-xs text-emerald-950 mb-5 leading-relaxed space-y-1.5">
          <strong className="text-emerald-900 block font-bold">
            Strict Clinician Protection & Safety Invariants (REHAB-11, S-20)
          </strong>
          <p>
            This protocol will be stored encrypted at rest using your personal encryption key. The
            app treats this prescription as <strong>read-only and inviolable</strong> — it will
            never be modified or overwritten by automated rules.
          </p>
          <p className="text-[11px] text-emerald-800 font-semibold border-t border-emerald-200/80 pt-1.5">
            Safety Invariant: A user-entered clinician protocol can never override red-flag
            emergency screening, pain threshold stops, or an active exercise safety block.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-800 text-xs mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest mb-1.5">
              Clinician / Clinic Name (Optional)
            </label>
            <input
              type="text"
              value={clinicianName}
              onChange={(e) => setClinicianName(e.target.value)}
              placeholder="e.g. Dr. Sarah Chen, PT, OCS"
              maxLength={120}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest mb-1.5">
              Current Stage / Restrictions (Optional)
            </label>
            <input
              type="text"
              value={currentStage}
              onChange={(e) => setCurrentStage(e.target.value)}
              placeholder="e.g. Post-op Week 6: Weight-bearing as tolerated, no squats past 60°"
              maxLength={200}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest mb-1.5">
              Prescription Instructions / Exercises <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              value={protocolText}
              onChange={(e) => setProtocolText(e.target.value)}
              placeholder="Enter exact exercises, sets, reps, ranges of motion, and restrictions prescribed by your clinician..."
              rows={6}
              maxLength={8000}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900 font-mono leading-relaxed"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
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
              className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-stone-950 hover:bg-stone-800 disabled:opacity-50 transition shadow-md"
            >
              {isSubmitting ? 'Encrypting & Saving...' : 'Save Inviolable Protocol'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
