import React, { useState } from 'react';

/**
 * RehabPlanCard (REHAB-01, REHAB-02, REHAB-08)
 *
 * Displays active rehab protocol, current phase details, goals,
 * stop threshold rules, criteria checklist, and advance confirmation dialog.
 */
export default function RehabPlanCard({
  plan,
  protocol,
  criteriaProgress = [],
  onOpenLogger,
  onAdvancePhase,
  onStepBackPhase,
  onOpenFlareUp,
  isAdvancing = false
}) {
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [userConfirms, setUserConfirms] = useState(false);
  const [romSelfReport, setRomSelfReport] = useState(false);
  const [strengthTestSelfReport, setStrengthTestSelfReport] = useState(false);
  const [advanceNote, setAdvanceNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!plan) return null;

  const currentPhase = plan.currentPhase || {};
  const phasePosition = currentPhase.position || 1;
  const isCompleted = plan.state === 'completed';

  const stopThreshold = currentPhase.stopThreshold || { pain_max: 3 };
  const allCriteriaMet = criteriaProgress.length > 0 && criteriaProgress.every((c) => c.met);

  // Check if ROM or strength test self-reports are required by the criteria
  const hasRomCriteria = currentPhase.graduationCriteria?.some((c) => c.type === 'rom_self_report');
  const hasStrengthCriteria = currentPhase.graduationCriteria?.some(
    (c) => c.type === 'strength_test_self_report'
  );

  const handleConfirmAdvance = async (e) => {
    e.preventDefault();
    if (!userConfirms) {
      setErrorMsg('You must confirm that you are ready to advance to the next phase.');
      return;
    }

    try {
      setErrorMsg('');
      await onAdvancePhase({
        userConfirms: true,
        rom_self_report: romSelfReport,
        strength_test_self_report: strengthTestSelfReport,
        note: advanceNote.trim() || undefined
      });
      setShowAdvanceModal(false);
      setUserConfirms(false);
      setAdvanceNote('');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to advance phase. Ensure all criteria are satisfied.');
    }
  };

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl relative overflow-hidden text-stone-900">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-orange-50 text-[#D95338] border border-orange-200">
              Rehab Program
            </span>
            {plan.source === 'clinician' ? (
              <span className="badge-allow">Clinician Protocol</span>
            ) : (
              <span className="badge-modify">Based on Published Research</span>
            )}
          </div>
          <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
            {protocol?.title || 'Active Physical Rehabilitation'}
          </h3>
          {protocol?.reviewer ? (
            <p className="text-xs text-stone-500 font-mono mt-0.5">
              Reviewed by {protocol.reviewer.name}, {protocol.reviewer.credential} (
              {protocol.reviewer.registrationNumber ||
                protocol.reviewer.registration_no ||
                'Reg Verified'}
              ) ·{' '}
              {protocol.reviewed_at
                ? new Date(protocol.reviewed_at).toISOString().split('T')[0]
                : 'Signed off'}
            </p>
          ) : (
            <p className="text-xs text-stone-500 font-mono mt-0.5">
              Protocol based on published research · Pending named physiotherapist sign-off
            </p>
          )}
        </div>

        {/* Phase Badge */}
        <div className="flex items-center gap-2">
          <div className="px-4 py-2 rounded-2xl bg-stone-100 border border-stone-200 text-right">
            <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500">
              Current Stage
            </p>
            <p className="text-sm font-extrabold text-stone-900">
              {isCompleted
                ? 'Completed'
                : `Phase ${phasePosition}: ${currentPhase.name || 'In Progress'}`}
            </p>
          </div>
        </div>
      </div>

      {/* Stop Threshold Rule Warning */}
      <div className="fh-still bg-orange-50 border border-orange-200/90 rounded-2xl p-4 mb-5 flex items-start gap-3">
        <span className="w-5 h-5 rounded-full bg-[#D95338] text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
          !
        </span>
        <div className="text-xs text-stone-800 leading-relaxed">
          <strong className="text-[#D95338] font-bold">Strict Stop Threshold:</strong> Pain rising
          above <span className="font-extrabold underline">{stopThreshold.pain_max}/10</span> in 2
          consecutive sessions automatically steps the plan back to the previous phase to protect
          healing tissue.
        </div>
      </div>

      {/* Goals & Details */}
      {!isCompleted && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-5">
            <h4 className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2.5">
              Phase Goals
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-stone-700">
              {(currentPhase.goals || ['Reduce pain and restore initial mobility']).map(
                (goal, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#D95338] font-bold mt-0.5">•</span>
                    <span>{goal}</span>
                  </li>
                )
              )}
            </ul>
          </div>

          <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-5">
            <h4 className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2.5">
              Graduation Checklist
            </h4>
            <ul className="space-y-2 text-xs">
              {(criteriaProgress.length > 0
                ? criteriaProgress
                : (currentPhase.graduationCriteria || []).map((c) => ({
                    label: c.label || c.type,
                    met: false
                  }))
              ).map((crit, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-stone-200"
                >
                  <span className={crit.met ? 'text-stone-900 font-bold' : 'text-stone-500'}>
                    {crit.label}
                  </span>
                  {crit.met ? (
                    <span className="badge-allow">✓ Met</span>
                  ) : (
                    <span className="text-stone-400 font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100">
                      Pending
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-100">
        <div className="flex items-center gap-2">
          {onOpenLogger && !isCompleted && (
            <button
              type="button"
              onClick={onOpenLogger}
              className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-[#D95338] hover:bg-[#C2432B] transition shadow-md shadow-[#D95338]/20 flex items-center gap-2"
            >
              <span>Log Today's Rehab</span>
            </button>
          )}

          {onOpenFlareUp && (
            <button
              type="button"
              onClick={onOpenFlareUp}
              className="px-4 py-2 rounded-full text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 transition flex items-center gap-1.5"
            >
              <span>⚡</span>
              <span>Flare-Up Triage</span>
            </button>
          )}

          {phasePosition > 1 && onStepBackPhase && (
            <button
              type="button"
              onClick={onStepBackPhase}
              className="px-4 py-2 rounded-full text-xs font-bold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
              title="Pain exceeding threshold in 2 consecutive sessions (PRD F4.8)"
            >
              Step Back (Phase {phasePosition - 1}) ↶
            </button>
          )}
        </div>

        {!isCompleted && onAdvancePhase && (
          <button
            type="button"
            onClick={() => setShowAdvanceModal(true)}
            className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              allCriteriaMet
                ? 'bg-stone-900 hover:bg-stone-800 text-white shadow-md'
                : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-300'
            }`}
          >
            <span>Advance to Phase {phasePosition + 1} →</span>
          </button>
        )}
      </div>

      {/* Manual Advance Confirmation Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-lg w-full p-6 sm:p-7 shadow-2xl relative text-stone-900">
            <h3 className="text-xl font-extrabold text-stone-900 mb-2">
              Advance to Phase {phasePosition + 1}
            </h3>
            <p className="text-xs text-stone-600 mb-4 leading-relaxed">
              Clinical rules require zero auto-advancement. Progression only occurs when you verify
              that you have satisfied all criteria without sharp pain or instability.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleConfirmAdvance} className="space-y-4">
              {/* Optional ROM self-report */}
              {hasRomCriteria && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF8F5] border-2 border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={romSelfReport}
                    onChange={(e) => setRomSelfReport(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-[#D95338] bg-white border-stone-300 focus:ring-[#D95338]"
                  />
                  <span className="text-xs text-stone-700">
                    <strong className="text-stone-900 block font-bold">
                      Full Pain-Free Range of Motion
                    </strong>
                    I can move through the prescribed range without sharp discomfort or guarding.
                  </span>
                </label>
              )}

              {/* Optional Strength self-report */}
              {hasStrengthCriteria && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF8F5] border-2 border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={strengthTestSelfReport}
                    onChange={(e) => setStrengthTestSelfReport(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-[#D95338] bg-white border-stone-300 focus:ring-[#D95338]"
                  />
                  <span className="text-xs text-stone-700">
                    <strong className="text-stone-900 block font-bold">
                      Strength / Stability Test Passed
                    </strong>
                    I completed the prescribed stability test without compensatory movement.
                  </span>
                </label>
              )}

              {/* Mandatory explicit user confirmation */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={userConfirms}
                  onChange={(e) => setUserConfirms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-[#D95338] bg-white border-stone-300 focus:ring-[#D95338]"
                />
                <span className="text-xs text-amber-950">
                  <strong className="text-amber-900 block font-bold">
                    User Confirmation (Mandatory)
                  </strong>
                  I explicitly confirm that I am ready to advance to Phase {phasePosition + 1}.
                </span>
              </label>

              {/* Optional note */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5">
                  Advancement Notes (Optional)
                </label>
                <textarea
                  value={advanceNote}
                  onChange={(e) => setAdvanceNote(e.target.value)}
                  placeholder="Notes on how the phase felt, balance improvements, etc."
                  rows={2}
                  maxLength={500}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  disabled={isAdvancing}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-stone-500 hover:text-stone-900 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!userConfirms || isAdvancing}
                  className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 disabled:cursor-not-allowed transition shadow-md"
                >
                  {isAdvancing ? 'Advancing...' : `Confirm & Advance to Phase ${phasePosition + 1}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
