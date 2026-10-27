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
  onOpenFlareUp,
  isAdvancing = false,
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
  const allCriteriaMet = criteriaProgress.length > 0 && criteriaProgress.every(c => c.met);

  // Check if ROM or strength test self-reports are required by the criteria
  const hasRomCriteria = currentPhase.graduationCriteria?.some(c => c.type === 'rom_self_report');
  const hasStrengthCriteria = currentPhase.graduationCriteria?.some(c => c.type === 'strength_test_self_report');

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
        note: advanceNote.trim() || undefined,
      });
      setShowAdvanceModal(false);
      setUserConfirms(false);
      setAdvanceNote('');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to advance phase. Ensure all criteria are satisfied.');
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Rehab Program
            </span>
            {plan.source === 'clinician' ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Clinician Protocol
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                Evidence-Based
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">
            {protocol?.title || 'Active Physical Rehabilitation'}
          </h3>
          {protocol?.reviewer && (
            <p className="text-xs text-slate-400 mt-0.5">
              Reviewed by {protocol.reviewer.name}, {protocol.reviewer.credential} ({protocol.reviewer.registrationNumber || protocol.reviewer.registration_no || 'Reg Verified'})
            </p>
          )}
        </div>

        {/* Phase Badge */}
        <div className="flex items-center gap-2">
          <div className="px-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-right">
            <p className="text-xs text-slate-400 font-medium">Current Stage</p>
            <p className="text-sm font-bold text-indigo-300">
              {isCompleted ? 'Completed' : `Phase ${phasePosition}: ${currentPhase.name || 'In Progress'}`}
            </p>
          </div>
        </div>
      </div>

      {/* Stop Threshold Rule Warning */}
      <div className="bg-amber-950/30 border border-amber-600/30 rounded-xl p-3.5 mb-5 flex items-start gap-3">
        <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <div className="text-xs text-amber-200/90 leading-relaxed">
          <strong className="text-amber-300 font-semibold">Strict Stop Threshold:</strong> Pain rising above{' '}
          <span className="font-bold underline">{stopThreshold.pain_max}/10</span> in 2 consecutive sessions automatically steps the plan back to the previous phase to protect healing tissue.
        </div>
      </div>

      {/* Goals & Details */}
      {!isCompleted && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Phase Goals</h4>
            <ul className="space-y-1.5 text-sm text-slate-300">
              {(currentPhase.goals || ['Reduce pain and restore initial mobility']).map((goal, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-indigo-400 mt-1">•</span>
                  <span>{goal}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Phase Graduation Checklist</h4>
            <ul className="space-y-2 text-xs">
              {(criteriaProgress.length > 0
                ? criteriaProgress
                : (currentPhase.graduationCriteria || []).map(c => ({ label: c.label || c.type, met: false }))
              ).map((crit, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-900/60">
                  <span className={crit.met ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                    {crit.label}
                  </span>
                  {crit.met ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold px-2 py-0.5 rounded bg-emerald-500/10">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      Met
                    </span>
                  ) : (
                    <span className="text-slate-500 font-medium px-2 py-0.5 rounded bg-slate-800">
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
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800/80">
        <div className="flex items-center gap-2">
          {onOpenLogger && !isCompleted && (
            <button
              type="button"
              onClick={onOpenLogger}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition shadow-lg shadow-indigo-600/20 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              Log Today's Rehab
            </button>
          )}

          {onOpenFlareUp && (
            <button
              type="button"
              onClick={onOpenFlareUp}
              className="px-3.5 py-2.5 rounded-xl text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition flex items-center gap-1.5"
            >
              <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Flare-Up Triage
            </button>
          )}
        </div>

        {!isCompleted && onAdvancePhase && (
          <button
            type="button"
            onClick={() => setShowAdvanceModal(true)}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              allCriteriaMet
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
            }`}
          >
            <span>Advance to Phase {phasePosition + 1}</span>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        )}
      </div>

      {/* Manual Advance Confirmation Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <h3 className="text-lg font-bold text-white mb-2">
              Advance to Phase {phasePosition + 1}
            </h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Clinical rules require zero auto-advancement. Progression only occurs when you verify that you have satisfied all criteria without sharp pain or instability.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleConfirmAdvance} className="space-y-4">
              {/* Optional ROM self-report */}
              {hasRomCriteria && (
                <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={romSelfReport}
                    onChange={(e) => setRomSelfReport(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-300">
                    <strong className="text-white block font-medium">Full Pain-Free Range of Motion</strong>
                    I can move through the prescribed range without sharp discomfort or guarding.
                  </span>
                </label>
              )}

              {/* Optional Strength self-report */}
              {hasStrengthCriteria && (
                <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={strengthTestSelfReport}
                    onChange={(e) => setStrengthTestSelfReport(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-300">
                    <strong className="text-white block font-medium">Strength / Stability Test Passed</strong>
                    I completed the prescribed stability test without compensatory movement.
                  </span>
                </label>
              )}

              {/* Mandatory explicit user confirmation */}
              <label className="flex items-start gap-3 p-3 rounded-xl bg-indigo-950/30 border border-indigo-700/40 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={userConfirms}
                  onChange={(e) => setUserConfirms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-600 focus:ring-indigo-500"
                />
                <span className="text-xs text-indigo-200">
                  <strong className="text-indigo-100 block font-semibold">User Confirmation (Mandatory)</strong>
                  I explicitly confirm that I am ready to advance to Phase {phasePosition + 1}.
                </span>
              </label>

              {/* Optional note */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Advancement Notes (Optional)
                </label>
                <textarea
                  value={advanceNote}
                  onChange={(e) => setAdvanceNote(e.target.value)}
                  placeholder="Notes on how the phase felt, balance improvements, etc."
                  rows={2}
                  maxLength={500}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  disabled={isAdvancing}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!userConfirms || isAdvancing}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg shadow-indigo-600/20"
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
