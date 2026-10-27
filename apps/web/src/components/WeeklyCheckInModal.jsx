import React, { useState } from 'react';

/**
 * Weekly check-in modal.
 * Completes in under 90 seconds, fully skippable (PRD P1, PROG-01).
 *
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {string} props.weekStart - YYYY-MM-DD
 * @param {boolean} [props.mindsetMode=false]
 * @param {Array<Object>} [props.activeInjuries=[]]
 * @param {Function} props.onSave - (checkInData) => Promise<void>
 * @param {Function} props.onSkip - () => void
 * @param {Function} props.onClose - () => void
 */
export function WeeklyCheckInModal({
  isOpen,
  weekStart,
  mindsetMode = false,
  activeInjuries = [],
  onSave,
  onSkip,
  onClose
}) {
  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [armCm, setArmCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [energy, setEnergy] = useState(3);
  const [pain, setPain] = useState(0);
  const [injuryStatuses, setInjuryStatuses] = useState(
    activeInjuries.map(i => ({
      injuryId: i.id,
      area: i.area,
      status: i.status || 'active',
      severity: i.severity ?? 3
    }))
  );
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleInjuryStatusChange = (injuryId, newStatus) => {
    setInjuryStatuses(prev =>
      prev.map(i => (i.injuryId === injuryId ? { ...i, status: newStatus } : i))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const measurements = {};
    if (waistCm) measurements.waistCm = parseFloat(waistCm);
    if (chestCm) measurements.chestCm = parseFloat(chestCm);
    if (hipCm) measurements.hipCm = parseFloat(hipCm);
    if (armCm) measurements.armCm = parseFloat(armCm);
    if (thighCm) measurements.thighCm = parseFloat(thighCm);

    const payload = {
      energy: energy ? parseInt(energy, 10) : null,
      pain: pain !== '' ? parseInt(pain, 10) : null,
      note: note.trim() || null
    };

    if (!mindsetMode && weightKg) {
      payload.weightKg = parseFloat(weightKg);
    }
    if (!mindsetMode && Object.keys(measurements).length > 0) {
      payload.measurements = measurements;
    }
    if (injuryStatuses.length > 0) {
      payload.injuryStatus = injuryStatuses.map(i => ({
        injuryId: i.injuryId,
        status: i.status,
        severity: i.severity
      }));
    }

    try {
      await onSave(payload);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex justify-between items-start">
          <div>
            <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
              Weekly Check-In
            </div>
            <h2 id="checkin-title" className="text-xl font-bold text-white">
              Week of {weekStart}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Optional & skippable anytime. All sensitive fields are end-to-end envelope encrypted.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          {mindsetMode && (
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3.5 text-xs text-emerald-200">
              🌱 <strong>Mindset Mode Active:</strong> Scale weight and measurement inputs are hidden to keep your focus entirely on habits, energy, and safe recovery.
            </div>
          )}

          {/* Energy Rating (1-5) */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Overall Energy Level (1-5)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[
                { val: 1, label: 'Exhausted' },
                { val: 2, label: 'Low' },
                { val: 3, label: 'Moderate' },
                { val: 4, label: 'High' },
                { val: 5, label: 'Peak' }
              ].map(item => (
                <button
                  key={item.val}
                  type="button"
                  onClick={() => setEnergy(item.val)}
                  className={`py-2 px-1 rounded-xl text-center text-xs font-semibold border transition ${
                    energy === item.val
                      ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-900/40'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  <div className="text-base font-bold">{item.val}</div>
                  <div className="text-[10px] text-slate-300 truncate">{item.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Pain Score (0-10) */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="checkin-pain" className="text-sm font-medium text-slate-300">
                Current Pain Level
              </label>
              <span className={`text-sm font-bold ${pain === 0 ? 'text-emerald-400' : pain <= 3 ? 'text-amber-400' : 'text-rose-400'}`}>
                {pain} / 10 {pain === 0 ? '(None)' : pain <= 3 ? '(Mild)' : pain <= 6 ? '(Moderate)' : '(Severe)'}
              </span>
            </div>
            <input
              id="checkin-pain"
              type="range"
              min="0"
              max="10"
              value={pain}
              onChange={(e) => setPain(parseInt(e.target.value, 10))}
              className="w-full accent-emerald-500 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          {/* Injury Status Review */}
          {injuryStatuses.length > 0 && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-300">
                Injury Status Review
              </label>
              {injuryStatuses.map(inj => (
                <div key={inj.injuryId} className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-200 capitalize">
                    {inj.area.replace('_', ' ')}
                  </span>
                  <div className="flex gap-1.5">
                    {['active', 'recovering', 'resolved'].map(statusOption => (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => handleInjuryStatusChange(inj.injuryId, statusOption)}
                        className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium capitalize transition ${
                          inj.status === statusOption
                            ? statusOption === 'resolved'
                              ? 'bg-emerald-600 border-emerald-400 text-white'
                              : statusOption === 'recovering'
                              ? 'bg-amber-600 border-amber-400 text-white'
                              : 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                      >
                        {statusOption}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Scale Weight & Measurements (Only when mindsetMode is OFF) */}
          {!mindsetMode && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div>
                <label htmlFor="checkin-weight" className="block text-xs font-medium text-slate-400 mb-1">
                  Body Weight (optional, kg)
                </label>
                <input
                  id="checkin-weight"
                  type="number"
                  step="0.1"
                  min="20"
                  max="500"
                  placeholder="e.g. 74.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2">
                  Circumference Measurements (optional, cm)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Waist"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Chest"
                    value={chestCm}
                    onChange={(e) => setChestCm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Hip"
                    value={hipCm}
                    onChange={(e) => setHipCm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Arm"
                    value={armCm}
                    onChange={(e) => setArmCm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Thigh"
                    value={thighCm}
                    onChange={(e) => setThighCm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label htmlFor="checkin-note" className="block text-xs font-medium text-slate-400 mb-1">
              Private Notes (optional)
            </label>
            <textarea
              id="checkin-note"
              rows={2}
              maxLength={1000}
              placeholder="How are you feeling this week? Any soreness or wins?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-800 flex justify-between items-center gap-3">
            <button
              type="button"
              onClick={onSkip}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700 transition"
            >
              Skip this week
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/50 transition disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Save Check-In'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
export default WeeklyCheckInModal;
