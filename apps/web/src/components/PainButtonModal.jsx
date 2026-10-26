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
  { id: 'neck', label: 'Neck' },
];

const SENSATIONS = [
  'sharp',
  'dull',
  'aching',
  'tingling',
  'numbness',
  'burning',
  'stiffness',
];

/**
 * One-Tap Pain Button and Triage modal.
 * Immediately pauses workout timer upon opening.
 */
export function PainButtonModal({
  onEmergencyPause,
  onSubmitReport,
  activeExerciseId = null,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [painLevel, setPainLevel] = useState(5);
  const [region, setRegion] = useState('lower_back');
  const [selectedSensations, setSelectedSensations] = useState(['sharp']);
  const [note, setNote] = useState('');
  const [triageResult, setTriageResult] = useState(null);

  const handleOpen = () => {
    setIsOpen(true);
    setTriageResult(null);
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
    const guidance = evaluatePainGuidance({
      pain: painLevel,
      region,
      sensation: selectedSensations,
    });
    setTriageResult(guidance);

    if (onSubmitReport) {
      onSubmitReport({
        pain: painLevel,
        region,
        sensation: selectedSensations,
        note,
        guidance: guidance.guidance,
        exerciseId: activeExerciseId,
      });
    }
  };

  return (
    <>
      {/* High-visibility Emergency Pain Button */}
      <button
        type="button"
        onClick={handleOpen}
        data-testid="pain-button"
        className="px-4 py-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold rounded-xl shadow-lg border border-rose-400 flex items-center space-x-2 transition"
      >
        <span>⚠️</span>
        <span>PAIN BUTTON</span>
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-slate-100 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
              <h2 className="text-xl font-bold text-rose-400 flex items-center space-x-2">
                <span>⚠️</span>
                <span>Pain Triage (Workout Paused)</span>
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="text-slate-400 hover:text-slate-200 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {triageResult ? (
              /* Triage Guidance Card */
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-xl border ${
                    triageResult.guidance === 'see_clinician'
                      ? 'bg-rose-950/60 border-rose-600 text-rose-200'
                      : triageResult.guidance === 'modify'
                      ? 'bg-amber-950/60 border-amber-600 text-amber-200'
                      : 'bg-emerald-950/60 border-emerald-600 text-emerald-200'
                  }`}
                >
                  <div className="text-xs uppercase font-extrabold tracking-wider mb-1">
                    Guidance: {triageResult.guidance.replace('_', ' ').toUpperCase()}
                  </div>
                  <p className="text-sm font-medium">{triageResult.summary}</p>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 font-semibold rounded-xl text-slate-200"
                >
                  Acknowledge & Close
                </button>
              </div>
            ) : (
              /* Questionnaire */
              <div className="space-y-4">
                {/* 1. Pain Scale 0-10 */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">
                      Pain Intensity (0 - 10)
                    </label>
                    <span className="text-lg font-bold text-rose-400">{painLevel} / 10</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    value={painLevel}
                    onChange={(e) => setPainLevel(parseInt(e.target.value, 10))}
                    className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>0: None</span>
                    <span>5: Moderate</span>
                    <span>10: Severe</span>
                  </div>
                </div>

                {/* 2. Body Region */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                    Affected Area
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full py-2 px-3 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 text-sm focus:outline-none focus:border-rose-500"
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
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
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
                          className={`px-2.5 py-1 text-xs rounded-lg font-medium border transition ${
                            isSelected
                              ? 'bg-rose-900/60 border-rose-500 text-rose-200'
                              : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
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
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                    Encrypted Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Describe what movement caused the pain..."
                    className="w-full py-1.5 px-3 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 text-sm focus:outline-none focus:border-rose-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleEvaluateAndSubmit}
                  className="w-full py-3 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold rounded-xl shadow-lg transition"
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
