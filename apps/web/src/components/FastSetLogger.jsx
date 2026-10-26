import React, { useState, useEffect } from 'react';

/**
 * Fast set logger enabling rapid < 8s set entry, numeric stepper controls,
 * pre-filled previous set values, and 1-tap "Repeat Set".
 */
export function FastSetLogger({
  exerciseName = 'Exercise',
  previousSet = null,
  onLogSet,
  disabled = false,
}) {
  const [weightKg, setWeightKg] = useState(previousSet?.weightKg ?? 60);
  const [reps, setReps] = useState(previousSet?.reps ?? 8);
  const [rpe, setRpe] = useState(previousSet?.rpe ?? 8);
  const [isWarmup, setIsWarmup] = useState(false);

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
    onLogSet({
      weightKg: parseFloat(weightKg) || 0,
      reps: parseInt(reps, 10) || 0,
      rpe: parseFloat(rpe) || null,
      isWarmup,
    });
  };

  const handleRepeatPrevious = () => {
    if (disabled || !onLogSet || !previousSet) return;
    onLogSet({
      weightKg: parseFloat(previousSet.weightKg) || 0,
      reps: parseInt(previousSet.reps, 10) || 0,
      rpe: parseFloat(previousSet.rpe) || null,
      isWarmup: Boolean(previousSet.isWarmup),
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-slate-100 shadow-lg">
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-lg text-slate-100">{exerciseName}</h3>
        <label className="flex items-center space-x-2 text-sm text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={isWarmup}
            onChange={(e) => setIsWarmup(e.target.checked)}
            className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-0"
            aria-label="Warmup set toggle"
          />
          <span>Warm-up</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Weight Input */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Weight (kg)</label>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setWeightKg((w) => Math.max(0, Math.round((w - 2.5) * 10) / 10))}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-200 font-bold"
              aria-label="Decrease weight"
            >
              -
            </button>
            <input
              type="number"
              step="0.5"
              value={weightKg}
              onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
              className="w-full text-center py-1.5 bg-slate-800 border border-slate-700 rounded text-slate-100 font-bold focus:outline-none focus:border-emerald-500"
              aria-label="Weight in kilograms"
            />
            <button
              type="button"
              onClick={() => setWeightKg((w) => Math.round((w + 2.5) * 10) / 10)}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-200 font-bold"
              aria-label="Increase weight"
            >
              +
            </button>
          </div>
        </div>

        {/* Reps Input */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Reps</label>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setReps((r) => Math.max(1, r - 1))}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-200 font-bold"
              aria-label="Decrease reps"
            >
              -
            </button>
            <input
              type="number"
              value={reps}
              onChange={(e) => setReps(parseInt(e.target.value, 10) || 0)}
              className="w-full text-center py-1.5 bg-slate-800 border border-slate-700 rounded text-slate-100 font-bold focus:outline-none focus:border-emerald-500"
              aria-label="Number of reps"
            />
            <button
              type="button"
              onClick={() => setReps((r) => r + 1)}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-200 font-bold"
              aria-label="Increase reps"
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="flex space-x-2">
        {previousSet && (
          <button
            type="button"
            onClick={handleRepeatPrevious}
            disabled={disabled}
            className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-slate-200 text-sm font-semibold rounded-lg transition"
          >
            Repeat Set ({previousSet.weightKg}kg × {previousSet.reps})
          </button>
        )}
        <button
          type="button"
          onClick={handleLog}
          disabled={disabled}
          className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow transition"
        >
          Log Set
        </button>
      </div>
    </div>
  );
}
export default FastSetLogger;
