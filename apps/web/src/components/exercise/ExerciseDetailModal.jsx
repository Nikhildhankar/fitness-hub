import React from 'react';

export default function ExerciseDetailModal({ exercise, safety, onClose, onAddToWorkout }) {
  if (!exercise) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white border border-stone-200 rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-stone-100 flex justify-between items-start bg-stone-50/50">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                {exercise.category} • {exercise.pattern}
              </span>
              {safety && (
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                    (safety.status || '').toLowerCase() === 'block' ||
                    (safety.status || '').toLowerCase() === 'skip'
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : (safety.status || '').toLowerCase() === 'modify'
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : (safety.status || '').toLowerCase() === 'warn'
                          ? 'bg-orange-100 text-orange-800 border border-orange-200'
                          : (safety.status || '').toLowerCase() === 'review_required'
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {safety.status?.replace('_', ' ')}
                </span>
              )}
            </div>
            <h3 className="text-xl font-extrabold text-stone-900 mt-1">{exercise.name}</h3>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 font-medium">
                Equipment: {exercise.equipment}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 font-medium">
                Muscles: {exercise.muscles?.join(', ')}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 p-1 text-sm font-mono"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm">
          {/* Safety Evaluation Card */}
          {safety && (safety.status || '').toLowerCase() !== 'allow' && (
            <div
              className={`p-4 rounded-2xl border ${
                (safety.status || '').toLowerCase() === 'block' ||
                (safety.status || '').toLowerCase() === 'skip'
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : (safety.status || '').toLowerCase() === 'review_required'
                    ? 'bg-purple-50 border-purple-200 text-purple-950'
                    : (safety.status || '').toLowerCase() === 'warn'
                      ? 'bg-orange-50 border-orange-200 text-orange-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="font-bold flex items-center space-x-1.5 mb-1">
                <span>
                  {(safety.status || '').toLowerCase() === 'block' ||
                  (safety.status || '').toLowerCase() === 'skip'
                    ? '🚫 Skipped / Blocked by Safety Rule'
                    : (safety.status || '').toLowerCase() === 'review_required'
                      ? '🩺 Physio Clinical Review Required'
                      : (safety.status || '').toLowerCase() === 'warn'
                        ? '⚠️ Caution: Submaximal Load Only'
                        : '⚡ Technique Modification Recommended'}
                </span>
              </div>
              <p className="text-xs leading-relaxed">{safety.reason}</p>
            </div>
          )}

          {/* Technique Cues */}
          {exercise.cues && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                Technique & Form Standards
              </h4>

              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1">
                <span className="font-bold text-stone-900 block text-xs">Setup & Position:</span>
                <p className="text-xs text-stone-600 leading-relaxed">{exercise.cues.setup}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1">
                <span className="font-bold text-stone-900 block text-xs">
                  Execution / Bar Path:
                </span>
                <p className="text-xs text-stone-600 leading-relaxed">{exercise.cues.execution}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100 space-y-1">
                <span className="font-bold text-rose-900 block text-xs">
                  Common Mistake to Avoid:
                </span>
                <p className="text-xs text-rose-800 leading-relaxed">{exercise.cues.mistake}</p>
              </div>
            </div>
          )}

          {/* Progressions and Regressions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] font-mono font-bold text-stone-400 uppercase block">
                Joint-Friendly Regression
              </span>
              <span className="font-bold text-stone-800 text-xs mt-0.5 block">
                {exercise.regression || 'Bodyweight variation'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] font-mono font-bold text-stone-400 uppercase block">
                Advanced Progression
              </span>
              <span className="font-bold text-stone-800 text-xs mt-0.5 block">
                {exercise.progression || 'Deficit or Pause variation'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-100 flex justify-between items-center bg-stone-50/40">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
          >
            Close
          </button>

          {onAddToWorkout && (
            <button
              onClick={() => {
                onAddToWorkout(exercise);
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs shadow-sm transition"
            >
              + Add to Workout Builder
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
