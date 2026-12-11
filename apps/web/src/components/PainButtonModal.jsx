import React, { useState } from 'react';
import { evaluatePainGuidance } from '@fitness-hub/rules';

const COMMON_REGIONS = [
  { id: 'shoulder_l', label: 'Left Shoulder' },
  { id: 'shoulder_r', label: 'Right Shoulder' },
  { id: 'lower_back', label: 'Lower Back' },
  { id: 'knee_l', label: 'Left Knee' },
  { id: 'knee_r', label: 'Right Knee' },
  { id: 'elbow_l', label: 'Left Elbow' },
  { id: 'elbow_r', label: 'Right Elbow' },
  { id: 'neck', label: 'Neck' }
];

const SENSATIONS = ['sharp', 'dull', 'aching', 'tingling', 'numbness', 'burning', 'stiffness'];

/**
 * One-Tap Pain Button and Triage modal.
 * Immediately pauses workout timer upon opening.
 */
export function PainButtonModal({ onEmergencyPause, onSubmitReport, activeExerciseId = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [painLevel, setPainLevel] = useState(5);
  const [region, setRegion] = useState('lower_back');
  const [selectedSensations, setSelectedSensations] = useState(['sharp']);
  const [note, setNote] = useState('');
  const [hasRedFlagSymptoms, setHasRedFlagSymptoms] = useState(false);
  const [triageResult, setTriageResult] = useState(null);

  const handleOpen = () => {
    setIsOpen(true);
    setTriageResult(null);
    setHasRedFlagSymptoms(false);
    if (onEmergencyPause) onEmergencyPause();
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const toggleSensation = (sens) => {
    setSelectedSensations((prev) =>
      prev.includes(sens) ? prev.filter((s) => s !== sens) : [...prev, sens]
    );
  };

  const handleEvaluateAndSubmit = () => {
    if (hasRedFlagSymptoms) {
      const emergencyGuidance = {
        guidance: 'see_clinician',
        action: 'emergency_stop',
        summary:
          'Emergency red-flag symptom reported. Cease all physical activity immediately and seek emergency medical evaluation (emergency room or immediate physician assessment).',
        pain: painLevel,
        region,
        sensation: selectedSensations,
        isEmergency: true
      };
      setTriageResult(emergencyGuidance);
      if (onSubmitReport) {
        onSubmitReport({
          pain: painLevel,
          region,
          sensation: selectedSensations,
          note,
          guidance: 'see_clinician',
          exerciseId: activeExerciseId,
          redFlag: true
        });
      }
      return;
    }

    const guidance = evaluatePainGuidance({
      pain: painLevel,
      region,
      sensation: selectedSensations
    });
    setTriageResult(guidance);

    if (onSubmitReport) {
      onSubmitReport({
        pain: painLevel,
        region,
        sensation: selectedSensations,
        note,
        guidance: guidance.guidance,
        exerciseId: activeExerciseId
      });
    }
  };

  return (
    <>
      {/* High-visibility Emergency Pain Button (Must stay still per Rule 3) */}
      <button
        type="button"
        onClick={handleOpen}
        data-testid="pain-button"
        id="pain-button-trigger"
        className="fh-still px-4 py-2 bg-[#D95338] hover:bg-[#C2432B] active:bg-[#A6331E] text-white font-extrabold rounded-full shadow-md shadow-[#D95338]/20 flex items-center space-x-1.5 transition text-xs sm:text-sm"
      >
        <span>!</span>
        <span>PAIN TRIAGE</span>
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-md">
          <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-md w-full p-6 sm:p-7 text-stone-900 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-stone-100">
              <h2 className="text-lg font-extrabold text-[#D95338] flex items-center space-x-2">
                <span>⚠️</span>
                <span>Pain Triage (Workout Paused)</span>
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="text-stone-400 hover:text-stone-900 text-sm font-mono font-bold p-1"
              >
                ✕
              </button>
            </div>

            {triageResult ? (
              /* Triage Guidance Card */
              <div className="space-y-4">
                <div
                  className={`fh-still p-4 rounded-2xl border-2 ${
                    triageResult.guidance === 'see_clinician'
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : triageResult.guidance === 'modify'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase font-extrabold tracking-wider mb-1">
                    Guidance: {triageResult.guidance.replace('_', ' ').toUpperCase()}
                  </div>
                  <p className="text-sm font-bold leading-relaxed">{triageResult.summary}</p>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-3 bg-stone-900 hover:bg-stone-800 font-bold rounded-full text-white text-xs sm:text-sm transition shadow-sm"
                >
                  Acknowledge & Close
                </button>
              </div>
            ) : (
              /* Questionnaire */
              <div className="space-y-4">
                {/* 1. Pain Scale 0-10 */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider">
                      Pain Intensity (0 - 10)
                    </label>
                    <span className="text-base font-mono font-extrabold text-[#D95338]">
                      {painLevel} / 10
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    value={painLevel}
                    onChange={(e) => setPainLevel(parseInt(e.target.value, 10))}
                    className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-[#D95338]"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-stone-400 mt-1">
                    <span>0: None</span>
                    <span>5: Moderate</span>
                    <span>10: Severe</span>
                  </div>
                </div>

                {/* 2. Body Region */}
                <div>
                  <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                    Affected Area
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full py-2.5 px-3.5 bg-stone-50 border border-stone-300 rounded-xl text-stone-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white"
                  >
                    {COMMON_REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Sensation Checklist */}
                <div>
                  <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                    Sensation Tags
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SENSATIONS.map((sens) => {
                      const isSelected = selectedSensations.includes(sens);
                      return (
                        <button
                          key={sens}
                          type="button"
                          onClick={() => toggleSensation(sens)}
                          className={`px-3 py-1 text-xs rounded-full font-bold border transition ${
                            isSelected
                              ? 'bg-stone-900 border-stone-900 text-white shadow-xs'
                              : 'bg-stone-50 border-stone-300 text-stone-700 hover:border-stone-400'
                          }`}
                        >
                          {sens}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Note */}
                <div>
                  <label className="block text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider mb-1">
                    Encrypted Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Describe what movement caused the pain..."
                    className="w-full py-2 px-3 bg-stone-50 border border-stone-300 rounded-xl text-stone-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white"
                  />
                </div>

                {/* Red-Flag Emergency Screening (REHAB-07, SAFETY S-20 - Must stay still per Rule 3) */}
                <div className="fh-still p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                  <div className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                    <span>🚨</span>
                    <span>Red-Flag Emergency Screening</span>
                  </div>
                  <label className="flex items-start space-x-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRedFlagSymptoms}
                      onChange={(e) => setHasRedFlagSymptoms(e.target.checked)}
                      className="mt-0.5 rounded text-rose-600 focus:ring-rose-500"
                    />
                    <div className="text-[11px] text-rose-950 leading-snug">
                      Severe sudden trauma, radiating numbness, electric shooting pain, loss of
                      feeling, or acute weakness.
                    </div>
                  </label>
                  {hasRedFlagSymptoms && (
                    <div className="fh-still p-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-[11px] leading-relaxed">
                      <strong>Immediate Emergency Notice:</strong> Stop all exercise immediately. Do
                      not attempt to stretch or push through. If accompanied by loss of
                      bowel/bladder control, severe chest pain, or sudden severe weakness, seek
                      immediate emergency medical attention (call emergency services or proceed to
                      the nearest emergency department).
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleEvaluateAndSubmit}
                  className="w-full py-3 bg-[#D95338] hover:bg-[#C2432B] text-white font-bold rounded-full shadow-md shadow-[#D95338]/20 transition text-xs sm:text-sm"
                >
                  Get Safety Guidance
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default PainButtonModal;
