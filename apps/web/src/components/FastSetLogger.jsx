import React, { useState, useEffect } from 'react';
import { useReplayClass } from '../lib/animations.jsx';

/**
 * Fast set logger enabling rapid < 8s set entry, numeric stepper controls,
 * pre-filled previous set values, and 1-tap "Repeat Set".
 */
export function FastSetLogger({
  exerciseName = 'Exercise',
  previousSet = null,
  onLogSet,
  disabled = false
}) {
  const [weightKg, setWeightKg] = useState(previousSet?.weightKg ?? 60);
  const [reps, setReps] = useState(previousSet?.reps ?? 8);
  const [rpe, setRpe] = useState(previousSet?.rpe ?? 8);
  const [isWarmup, setIsWarmup] = useState(false);
  const [logCount, setLogCount] = useState(0);
  const checkPopRef = useReplayClass(logCount > 0 ? logCount : null, 'fh-check-pop');

  useEffect(() => {
    if (previousSet) {
      if (previousSet.weightKg !== undefined && previousSet.weightKg !== null) {
        setWeightKg(previousSet.weightKg);
      }
      if (previousSet.reps !== undefined && previousSet.reps !== null) {
        setReps(previousSet.reps);
      }
      if (previousSet.rpe !== undefined && previousSet.rpe !== null) {
        setRpe(previousSet.rpe);
      }
    }
  }, [previousSet]);

  const handleLog = () => {
    if (disabled || !onLogSet) return;
    setLogCount((c) => c + 1);
    onLogSet({
      weightKg: parseFloat(weightKg) || 0,
      reps: parseInt(reps, 10) || 0,
      rpe: parseFloat(rpe) || null,
      isWarmup
    });
  };

  const handleRepeatPrevious = () => {
    if (disabled || !onLogSet || !previousSet) return;
    setLogCount((c) => c + 1);
    onLogSet({
      weightKg: parseFloat(previousSet.weightKg) || 0,
      reps: parseInt(previousSet.reps, 10) || 0,
      rpe: parseFloat(previousSet.rpe) || null,
      isWarmup: Boolean(previousSet.isWarmup)
    });
  };

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[24px] p-5 text-stone-900 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
            Fast Logger
          </span>
          <h3 className="font-extrabold text-base text-stone-900">{exerciseName}</h3>
        </div>
        <label className="flex items-center space-x-2 text-xs font-semibold text-stone-600 cursor-pointer bg-stone-100 px-3 py-1.5 rounded-full hover:bg-stone-200 transition">
          <input
            type="checkbox"
            checked={isWarmup}
            onChange={(e) => setIsWarmup(e.target.checked)}
            className="rounded border-stone-400 text-[#D95338] focus:ring-0"
            aria-label="Warmup set toggle"
          />
          <span>Warm-up</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Weight Input */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
            Weight (kg)
          </label>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setWeightKg((w) => Math.max(0, Math.round((w - 2.5) * 10) / 10))}
              className="fh-press w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
              aria-label="Decrease weight"
            >
              −
            </button>
            <input
              type="number"
              step="0.5"
              value={weightKg}
              onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
              className="w-full text-center py-2 bg-stone-50 border border-stone-300 rounded-xl text-stone-900 font-mono font-bold text-base focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white"
              aria-label="Weight in kilograms"
            />
            <button
              type="button"
              onClick={() => setWeightKg((w) => Math.round((w + 2.5) * 10) / 10)}
              className="fh-press w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
              aria-label="Increase weight"
            >
              +
            </button>
          </div>
        </div>

        {/* Reps Input */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
            Reps
          </label>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setReps((r) => Math.max(1, r - 1))}
              className="fh-press w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
              aria-label="Decrease reps"
            >
              −
            </button>
            <input
              type="number"
              value={reps}
              onChange={(e) => setReps(parseInt(e.target.value, 10) || 0)}
              className="w-full text-center py-2 bg-stone-50 border border-stone-300 rounded-xl text-stone-900 font-mono font-bold text-base focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white"
              aria-label="Number of reps"
            />
            <button
              type="button"
              onClick={() => setReps((r) => r + 1)}
              className="fh-press w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
              aria-label="Increase reps"
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        {previousSet && (
          <button
            type="button"
            onClick={handleRepeatPrevious}
            disabled={disabled}
            className="fh-press flex-1 py-3 px-4 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 border border-stone-300 text-stone-800 text-xs sm:text-sm font-bold rounded-xl transition"
          >
            Repeat Set ({previousSet.weightKg}kg × {previousSet.reps})
          </button>
        )}
        <button
          type="button"
          onClick={handleLog}
          disabled={disabled}
          aria-label="Log Set"
          className="fh-press flex-1 py-3 px-4 bg-[#D95338] hover:bg-[#C2432B] active:bg-[#A6331E] text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-[#D95338]/20 transition flex items-center justify-center gap-1.5"
        >
          <span ref={checkPopRef} className="inline-block">
            ✓
          </span>
          <span>Log Set</span>
        </button>
      </div>
    </div>
  );
}

export default FastSetLogger;
