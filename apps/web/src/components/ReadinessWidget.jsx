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
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'lighter':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      default:
        return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
      <div className="flex justify-between items-center mb-4">
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Daily Check-In</span>
          <h3 className="text-base font-bold text-white">Daily Readiness</h3>
        </div>
        <div className="flex items-center gap-2">
          {savedSuccess && (
            <span className="text-[10px] text-emerald-400 font-medium">Saved</span>
          )}
          <span
            className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${getBadgeStyle(
              result?.recommendation
            )}`}
          >
            {result?.recommendation || 'Normal'} Day
          </span>
        </div>
      </div>

      <p className="text-xs text-slate-300 mb-4 bg-slate-800/40 border border-slate-800 rounded-xl p-3">
        💡 {result?.reason}
      </p>

      {/* 3 Rapid Taps */}
      <div className="space-y-3.5">
        {/* Sleep (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-slate-300 mb-1 font-medium">
            <span>Sleep Quality</span>
            <span className="text-slate-400">{sleep}/5</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSleep(lvl);
                  handleUpdate(lvl, null, null);
                }}
                className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                  sleep === lvl
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Soreness (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-slate-300 mb-1 font-medium">
            <span>Muscle Soreness</span>
            <span className="text-slate-400">{soreness === 1 ? 'None (1)' : soreness === 5 ? 'Severe (5)' : `${soreness}/5`}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSoreness(lvl);
                  handleUpdate(null, lvl, null);
                }}
                className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                  soreness === lvl
                    ? lvl >= 4
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Energy (1-5) */}
        <div>
          <div className="flex justify-between text-xs text-slate-300 mb-1 font-medium">
            <span>Energy Level</span>
            <span className="text-slate-400">{energy}/5</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setEnergy(lvl);
                  handleUpdate(null, null, lvl);
                }}
                className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                  energy === lvl
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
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
