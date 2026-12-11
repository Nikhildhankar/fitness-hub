import React, { useState } from 'react';
import { evaluateReadiness } from '@fitness-hub/rules';

/**
 * 3-tap daily readiness widget.
 * (WORK-10)
 *
 * @param {Object} props
 * @param {string} [props.todayDate] - YYYY-MM-DD
 * @param {Object} [props.existingReadiness] - { sleep, soreness, energy, recommendation, reason }
 * @param {Function} props.onSave - (readinessData) => Promise<{ recommendation, reason }>
 */
export function ReadinessWidget({
  todayDate = new Date().toISOString().slice(0, 10),
  existingReadiness,
  onSave
}) {
  const [sleep, setSleep] = useState(existingReadiness?.sleep ?? 3);
  const [soreness, setSoreness] = useState(existingReadiness?.soreness ?? 2);
  const [energy, setEnergy] = useState(existingReadiness?.energy ?? 3);
  const [result, setResult] = useState(
    existingReadiness?.recommendation
      ? {
          recommendation: existingReadiness.recommendation,
          reason: existingReadiness.reason
        }
      : evaluateReadiness({
          sleep: existingReadiness?.sleep ?? 3,
          soreness: existingReadiness?.soreness ?? 2,
          energy: existingReadiness?.energy ?? 3
        })
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(Boolean(existingReadiness));

  const handleUpdate = async (newSleep, newSoreness, newEnergy) => {
    const s = newSleep ?? sleep;
    const so = newSoreness ?? soreness;
    const e = newEnergy ?? energy;

    const evalResult = evaluateReadiness({ sleep: s, soreness: so, energy: e });
    setResult(evalResult);
    setSavedSuccess(false);

    if (onSave) {
      setIsSaving(true);
      try {
        const serverResult = await onSave({
          onDate: todayDate,
          sleep: s,
          soreness: so,
          energy: e
        });
        if (serverResult) {
          setResult(serverResult);
        }
        setSavedSuccess(true);
      } catch (err) {
        console.error('Failed to save readiness:', err);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const getBadgeStyle = (rec) => {
    switch (rec) {
      case 'heavier':
        return 'badge-allow';
      case 'lighter':
        return 'badge-warn';
      default:
        return 'badge-modify';
    }
  };

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 shadow-sm text-stone-900">
      <div className="flex justify-between items-center mb-4">
        <div>
          <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase tracking-widest">
            Daily Check-In
          </span>
          <h3 className="text-base font-extrabold text-stone-900">Daily Readiness</h3>
        </div>
        <div className="flex items-center gap-2">
          {savedSuccess && (
            <span className="text-[10px] font-mono font-bold text-emerald-700">Saved ✓</span>
          )}
          <span className={getBadgeStyle(result?.recommendation)}>
            {result?.recommendation || 'Normal'} Day
          </span>
        </div>
      </div>

      <p className="text-xs text-stone-700 mb-4 bg-[#FAF8F5] border border-stone-200 rounded-2xl p-3.5 leading-relaxed">
        💡 {result?.reason}
      </p>

      {/* 3 Rapid Taps */}
      <div className="space-y-4">
        {/* Sleep (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-stone-700 mb-1.5 font-bold">
            <span>Sleep Quality</span>
            <span className="font-mono text-stone-500">{sleep}/5</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSleep(lvl);
                  handleUpdate(lvl, null, null);
                }}
                className={`py-2 text-xs font-mono font-bold rounded-xl border transition ${
                  sleep === lvl
                    ? 'bg-stone-900 border-stone-900 text-white shadow-sm'
                    : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Soreness (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-stone-700 mb-1.5 font-bold">
            <span>Muscle Soreness</span>
            <span className="font-mono text-stone-500">
              {soreness === 1 ? 'None (1)' : soreness === 5 ? 'Severe (5)' : `${soreness}/5`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSoreness(lvl);
                  handleUpdate(null, lvl, null);
                }}
                className={`py-2 text-xs font-mono font-bold rounded-xl border transition ${
                  soreness === lvl
                    ? lvl >= 4
                      ? 'bg-[#D95338] border-[#D95338] text-white shadow-sm'
                      : 'bg-amber-600 border-amber-600 text-white shadow-sm'
                    : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Energy (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-stone-700 mb-1.5 font-bold">
            <span>Energy Level</span>
            <span className="font-mono text-stone-500">{energy}/5</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setEnergy(lvl);
                  handleUpdate(null, null, lvl);
                }}
                className={`py-2 text-xs font-mono font-bold rounded-xl border transition ${
                  energy === lvl
                    ? 'bg-stone-900 border-stone-900 text-white shadow-sm'
                    : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
export default ReadinessWidget;
