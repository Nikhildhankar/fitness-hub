import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { COMPREHENSIVE_EXERCISES, evaluateExerciseSafety } from '../../data/exerciseLibraryData.js';

export default function WorkoutBuilderModal({
  isOpen,
  onClose,
  initialRoutine = null,
  onSaveRoutine,
  onStartWorkoutNow
}) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [routineName, setRoutineName] = useState('');
  const [targetSplit, setTargetSplit] = useState('Full Body');
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [isExercisePickerOpen, setIsExercisePickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [swapTargetIndex, setSwapTargetIndex] = useState(null);

  // Sync initialRoutine when opened in edit/customize mode
  useEffect(() => {
    if (initialRoutine) {
      setRoutineName(initialRoutine.name || '');
      setTargetSplit(initialRoutine.split || 'Full Body');
      if (initialRoutine.exercises) {
        setSelectedExercises(
          initialRoutine.exercises.map((ex, idx) => ({
            instanceId: `inst-${idx}-${Date.now()}`,
            exerciseId: ex.exerciseId || ex.id || `ex-${idx}`,
            name: ex.name,
            pattern: ex.pattern || 'Compound',
            equipment: ex.equipment || 'Full Gym',
            isSuperset: Boolean(ex.isSuperset),
            safety: evaluateExerciseSafety(ex, user?.activeInjuries || []),
            sets:
              ex.sets && ex.sets.length > 0
                ? ex.sets.map((s) => ({
                    type: s.type || 'Working',
                    weightKg: s.weightKg !== undefined ? s.weightKg : 20,
                    reps: s.reps || 10,
                    restSeconds: s.restSeconds || 90,
                    rpe: s.rpe || 8
                  }))
                : [
                    { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 },
                    { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 },
                    { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 }
                  ]
          }))
        );
      }
    } else {
      setRoutineName('');
      setTargetSplit('Full Body');
      setSelectedExercises([]);
    }
  }, [initialRoutine, isOpen, user?.activeInjuries]);

  if (!isOpen) return null;

  const handleAddExercise = (exercise) => {
    const safety = evaluateExerciseSafety(exercise, user?.activeInjuries);
    const newEntry = {
      instanceId: `${exercise.id}-${Date.now()}`,
      exerciseId: exercise.id,
      name: exercise.name,
      pattern: exercise.pattern,
      equipment: exercise.equipment,
      isSuperset: false,
      safety,
      sets: [
        { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 },
        { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 },
        { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90, rpe: 8 }
      ]
    };

    if (swapTargetIndex !== null) {
      // 1-tap swap replacement
      const copy = [...selectedExercises];
      copy[swapTargetIndex] = newEntry;
      setSelectedExercises(copy);
      setSwapTargetIndex(null);
      showToast(`Swapped with "${exercise.name}"`);
    } else {
      setSelectedExercises((prev) => [...prev, newEntry]);
      showToast(`Added "${exercise.name}" to routine`);
    }

    setIsExercisePickerOpen(false);
    setPickerSearch('');
  };

  const handleRemoveExercise = (instanceId) => {
    setSelectedExercises((prev) => prev.filter((e) => e.instanceId !== instanceId));
  };

  const handleMoveExercise = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedExercises.length) return;
    const copy = [...selectedExercises];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    setSelectedExercises(copy);
  };

  const handleToggleSuperset = (index) => {
    setSelectedExercises((prev) =>
      prev.map((ex, i) => (i === index ? { ...ex, isSuperset: !ex.isSuperset } : ex))
    );
  };

  const handleAddSet = (instanceId) => {
    setSelectedExercises((prev) =>
      prev.map((ex) => {
        if (ex.instanceId !== instanceId) return ex;
        const lastSet = ex.sets[ex.sets.length - 1] || {
          type: 'Working',
          reps: 10,
          weightKg: 20,
          restSeconds: 90,
          rpe: 8
        };
        return {
          ...ex,
          sets: [...ex.sets, { ...lastSet }]
        };
      })
    );
  };

  const handleRemoveSet = (instanceId, setIndex) => {
    setSelectedExercises((prev) =>
      prev.map((ex) => {
        if (ex.instanceId !== instanceId) return ex;
        if (ex.sets.length <= 1) return ex;
        return {
          ...ex,
          sets: ex.sets.filter((_, idx) => idx !== setIndex)
        };
      })
    );
  };

  const handleUpdateSet = (instanceId, setIndex, field, value) => {
    setSelectedExercises((prev) =>
      prev.map((ex) => {
        if (ex.instanceId !== instanceId) return ex;
        const updatedSets = [...ex.sets];
        updatedSets[setIndex] = { ...updatedSets[setIndex], [field]: value };
        return { ...ex, sets: updatedSets };
      })
    );
  };

  const totalSets = selectedExercises.reduce((sum, e) => sum + e.sets.length, 0);
  const estimatedMinutes = Math.round(totalSets * 2.5 + selectedExercises.length * 2);

  const handleSave = () => {
    if (!routineName.trim()) {
      showToast('Please name your workout routine.', 'warn');
      return;
    }
    if (selectedExercises.length === 0) {
      showToast('Please add at least one exercise.', 'warn');
      return;
    }

    const routine = {
      id: initialRoutine?.id || `routine-${Date.now()}`,
      name: routineName.trim(),
      split: targetSplit,
      durationMinutes: estimatedMinutes,
      exercises: selectedExercises,
      createdAt: initialRoutine?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSaveRoutine(routine);
    showToast(`Saved routine "${routine.name}"!`);
    onClose();
  };

  const handleStartNow = () => {
    if (!routineName.trim() || selectedExercises.length === 0) {
      showToast('Please add exercises and name your workout before starting.', 'warn');
      return;
    }
    const routine = {
      id: initialRoutine?.id || `routine-${Date.now()}`,
      name: routineName.trim(),
      split: targetSplit,
      durationMinutes: estimatedMinutes,
      exercises: selectedExercises
    };
    onStartWorkoutNow(routine);
    onClose();
  };

  return (
    <div className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md">
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                {initialRoutine ? 'Customize Routine' : 'Custom Routine Builder'}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                Rule-Validated
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-900 mt-1">
              {initialRoutine ? `Edit "${initialRoutine.name}"` : 'Design Custom Workout'}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 text-sm font-mono p-1"
          >
            ✕
          </button>
        </div>

        {/* Builder Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-bold text-stone-700">Workout / Routine Name *</label>
              <input
                type="text"
                required
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="e.g. Upper Body Hypertrophy (Knee Safe)"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700">Training Split</label>
              <select
                value={targetSplit}
                onChange={(e) => setTargetSplit(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Full Body">Full Body</option>
                <option value="Upper Body">Upper Body</option>
                <option value="Lower Body">Lower Body</option>
                <option value="Push">Push</option>
                <option value="Pull">Pull</option>
                <option value="Legs">Legs</option>
                <option value="Spine Sparing">Spine Sparing</option>
                <option value="Rehab Blend">Rehab & Joint Sparing</option>
                <option value="Home / Minimal">Home / Minimal</option>
              </select>
            </div>
          </div>

          {/* Exercise List */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Exercises & Sets ({selectedExercises.length} movements, {totalSets} sets, ~
                {estimatedMinutes} min)
              </h4>

              <button
                type="button"
                onClick={() => {
                  setSwapTargetIndex(null);
                  setIsExercisePickerOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs shadow-sm transition flex items-center space-x-1.5"
              >
                <span>+ Add Exercise</span>
              </button>
            </div>

            {selectedExercises.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-stone-200 rounded-2xl space-y-3">
                <span className="text-3xl">🏋️</span>
                <p className="text-xs font-semibold text-stone-600">
                  No movements added yet. Click "+ Add Exercise" to choose from 100+ movements.
                </p>
                <button
                  onClick={() => {
                    setSwapTargetIndex(null);
                    setIsExercisePickerOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 transition"
                >
                  Browse Exercise Library
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {selectedExercises.map((entry, index) => (
                  <div
                    key={entry.instanceId}
                    className={`border rounded-2xl p-4 sm:p-5 bg-stone-50/40 space-y-3 shadow-xs ${
                      entry.isSuperset ? 'border-amber-400 bg-amber-50/20' : 'border-stone-200'
                    }`}
                  >
                    {/* Exercise Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-200">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-stone-400">
                          #{index + 1}
                        </span>
                        <h5 className="font-extrabold text-stone-900 text-sm sm:text-base">
                          {entry.name}
                        </h5>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            entry.safety.status === 'block' || entry.safety.status === 'SKIP'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : entry.safety.status === 'review_required'
                                ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                : entry.safety.status === 'MODIFY'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {entry.safety.status === 'SKIP' ? 'BLOCK' : entry.safety.status}
                        </span>

                        {entry.isSuperset && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            ⚡ Superset Paired
                          </span>
                        )}
                      </div>

                      {/* Reorder & Superset Actions */}
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleSuperset(index)}
                          className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition ${
                            entry.isSuperset
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                          }`}
                          title="Toggle Superset Pairing"
                        >
                          ⚡ Superset
                        </button>

                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveExercise(index, -1)}
                          className="px-2 py-1 text-xs font-bold text-stone-500 hover:text-stone-900 disabled:opacity-30 rounded-lg bg-white border border-stone-200"
                          title="Move up"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          disabled={index === selectedExercises.length - 1}
                          onClick={() => handleMoveExercise(index, 1)}
                          className="px-2 py-1 text-xs font-bold text-stone-500 hover:text-stone-900 disabled:opacity-30 rounded-lg bg-white border border-stone-200"
                          title="Move down"
                        >
                          ▼
                        </button>

                        {/* 1-Tap Alternative Swap for Modify / Warn items */}
                        {entry.safety.status !== 'ALLOW' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSwapTargetIndex(index);
                              setIsExercisePickerOpen(true);
                            }}
                            className="px-2.5 py-1 text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg transition"
                            title="Swap with clean alternative"
                          >
                            🔄 Swap
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(entry.instanceId)}
                          className="px-2 py-1 text-xs font-bold text-stone-400 hover:text-rose-600 rounded-lg bg-white border border-stone-200"
                          title="Remove exercise"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {/* Safety reason if modified */}
                    {entry.safety.status !== 'ALLOW' && (
                      <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 font-medium">
                        ⚠️ <strong>Clinical Notice:</strong> {entry.safety.reason}
                      </p>
                    )}

                    {/* Sets Table */}
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-12 gap-2 text-[10px] font-mono font-bold uppercase text-stone-400 px-2">
                        <span className="col-span-1">Set</span>
                        <span className="col-span-3">Type</span>
                        <span className="col-span-3">Weight (kg)</span>
                        <span className="col-span-3">Reps / Sec</span>
                        <span className="col-span-2 text-right">Rest</span>
                      </div>

                      {entry.sets.map((set, sIdx) => (
                        <div
                          key={sIdx}
                          className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-stone-200 shadow-2xs"
                        >
                          <span className="col-span-1 font-mono text-xs font-bold text-stone-400 px-1">
                            {sIdx + 1}
                          </span>

                          <select
                            value={set.type}
                            onChange={(e) =>
                              handleUpdateSet(entry.instanceId, sIdx, 'type', e.target.value)
                            }
                            className="col-span-3 py-1 px-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold"
                          >
                            <option value="Working">Working</option>
                            <option value="Warm-up">Warm-up</option>
                            <option value="Drop Set">Drop Set</option>
                            <option value="Isometric">Isometric</option>
                          </select>

                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={set.weightKg}
                            onChange={(e) =>
                              handleUpdateSet(
                                entry.instanceId,
                                sIdx,
                                'weightKg',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="col-span-3 py-1 px-2.5 rounded-lg border border-stone-200 text-xs font-mono font-bold"
                          />

                          <input
                            type="number"
                            min="1"
                            max="100"
                            value={set.reps}
                            onChange={(e) =>
                              handleUpdateSet(
                                entry.instanceId,
                                sIdx,
                                'reps',
                                parseInt(e.target.value, 10) || 1
                              )
                            }
                            className="col-span-3 py-1 px-2.5 rounded-lg border border-stone-200 text-xs font-mono font-bold"
                          />

                          <select
                            value={set.restSeconds}
                            onChange={(e) =>
                              handleUpdateSet(
                                entry.instanceId,
                                sIdx,
                                'restSeconds',
                                parseInt(e.target.value, 10)
                              )
                            }
                            className="col-span-2 py-1 px-1.5 rounded-lg border border-stone-200 bg-white font-mono text-[11px]"
                          >
                            <option value="30">30s</option>
                            <option value="60">60s</option>
                            <option value="90">90s</option>
                            <option value="120">2m</option>
                            <option value="180">3m</option>
                          </select>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleAddSet(entry.instanceId)}
                        className="text-xs font-bold text-stone-600 hover:text-stone-900 py-1 px-2 rounded-lg hover:bg-stone-200/50 transition inline-flex items-center space-x-1"
                      >
                        <span>+ Add Set</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50/60">
          <div className="text-xs font-mono text-stone-500">
            {selectedExercises.length} exercises • {totalSets} sets • Est. {estimatedMinutes} mins
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200 transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 font-bold text-xs transition"
            >
              Save Template
            </button>

            <button
              type="button"
              onClick={handleStartNow}
              className="px-5 py-2.5 rounded-xl bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs shadow-md transition"
            >
              Start Workout Now →
            </button>
          </div>
        </div>
      </div>

      {/* Exercise Picker Modal (PRD F2.2: Blocked items strictly hidden) */}
      {isExercisePickerOpen && (
        <div className="fh-modal-backdrop-in fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
              <div>
                <h4 className="font-extrabold text-stone-900 text-base">
                  {swapTargetIndex !== null
                    ? 'Select Safe Alternative Movement'
                    : 'Select Movement'}
                </h4>
                <p className="text-[11px] text-stone-500">
                  {swapTargetIndex !== null
                    ? 'Replacing with non-contraindicated exercise'
                    : 'Blocked movements are hidden by clinical safety rules'}
                </p>
              </div>
              <button
                onClick={() => {
                  setIsExercisePickerOpen(false);
                  setSwapTargetIndex(null);
                }}
                className="text-stone-400 font-mono text-xs p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-4 border-b border-stone-100">
              <input
                type="text"
                autoFocus
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search by exercise name, muscle, equipment..."
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
              />
            </div>

            <div className="overflow-y-auto divide-y divide-stone-100 p-2">
              {COMPREHENSIVE_EXERCISES.filter((e) => {
                const safety = evaluateExerciseSafety(e, user?.activeInjuries || []);
                // PRD F2.2 / Audit Item 1: Blocked exercises are hidden everywhere, builder included
                if (
                  safety.status === 'block' ||
                  safety.status === 'SKIP' ||
                  safety.status === 'review_required'
                )
                  return false;

                if (!pickerSearch) return true;
                return (
                  e.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
                  e.muscles?.some((m) => m.toLowerCase().includes(pickerSearch.toLowerCase())) ||
                  e.category?.toLowerCase().includes(pickerSearch.toLowerCase()) ||
                  e.equipment?.toLowerCase().includes(pickerSearch.toLowerCase())
                );
              }).map((ex) => {
                const safety = evaluateExerciseSafety(ex, user?.activeInjuries || []);
                return (
                  <button
                    key={ex.id}
                    onClick={() => handleAddExercise(ex)}
                    className="w-full p-3 text-left hover:bg-stone-50 rounded-xl transition flex justify-between items-center group"
                  >
                    <div>
                      <div className="font-bold text-xs text-stone-900 group-hover:text-[#D95338]">
                        {ex.name}
                      </div>
                      <div className="text-[10px] text-stone-500 font-mono">
                        {ex.equipment} • {ex.category} • {ex.pattern}
                      </div>
                      {safety.status === 'MODIFY' && (
                        <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                          ⚠️ {safety.reason}
                        </div>
                      )}
                    </div>

                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                        safety.status === 'MODIFY'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {safety.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
