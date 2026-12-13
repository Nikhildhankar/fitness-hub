import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from '../../router/Router.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { COMPREHENSIVE_EXERCISES, evaluateExerciseSafety } from '../../data/exerciseLibraryData.js';
import { evaluateReadiness } from '@fitness-hub/rules';
import { enqueueTask } from '../../db/indexeddb.js';
import { checkupApi } from '../../api/checkupApi.js';
import { FastSetLogger } from '../FastSetLogger.jsx';
import { RestTimer } from '../RestTimer.jsx';
import { PlateCalculator } from '../PlateCalculator.jsx';
import { ReadinessWidget } from '../ReadinessWidget.jsx';
import { Stagger } from '../../lib/animations.jsx';

function getSafeAlternatives(exercise, activeInjuries) {
  const libMatch = COMPREHENSIVE_EXERCISES.find(
    (c) => c.name.toLowerCase() === (exercise?.name || '').toLowerCase()
  );
  const targetPattern = (exercise?.pattern || libMatch?.pattern || '').toLowerCase();
  const regressionName = (libMatch?.regression || '').toLowerCase();

  const safe = COMPREHENSIVE_EXERCISES.filter((candidate) => {
    if (candidate.name.toLowerCase() === (exercise?.name || '').toLowerCase()) return false;
    const safety = evaluateExerciseSafety(candidate, activeInjuries);
    return safety.status === 'ALLOW' || safety.status === 'allow';
  });

  const prioritized = [
    ...safe.filter((c) => regressionName && c.name.toLowerCase() === regressionName),
    ...safe.filter(
      (c) =>
        (!regressionName || c.name.toLowerCase() !== regressionName) &&
        targetPattern &&
        (c.pattern || '').toLowerCase() === targetPattern
    ),
    ...safe.filter(
      (c) =>
        (!regressionName || c.name.toLowerCase() !== regressionName) &&
        (!targetPattern || (c.pattern || '').toLowerCase() !== targetPattern)
    )
  ];

  return prioritized.slice(0, 4);
}

export default function TodayWorkoutView({
  onOpenFlareUpModal,
  onOpenRehabLogger,
  onUpdateInjury
}) {
  const { user } = useAuth();
  const activeInjuries = user?.activeInjuries || [];
  const [isFocusMode, setIsFocusMode] = useState(false);

  const [activeWorkout, setActiveWorkout] = useState(() => {
    try {
      if (user?.id) {
        const stored = localStorage.getItem(`fh_${user.id}_active_workout`);
        if (stored) return JSON.parse(stored);
      }
      return null;
    } catch {
      return null;
    }
  });

  // Sync active workout whenever authenticated user ID changes
  React.useEffect(() => {
    try {
      if (user?.id) {
        const stored = localStorage.getItem(`fh_${user.id}_active_workout`);
        if (stored) {
          setActiveWorkout(JSON.parse(stored));
        } else {
          setActiveWorkout(null);
        }
      } else {
        setActiveWorkout(null);
      }
    } catch {
      setActiveWorkout(null);
    }
  }, [user?.id]);

  // Base fallback exercises if user has not loaded a custom routine
  const baseExercises = useMemo(() => {
    if (activeWorkout?.exercises?.length) {
      return activeWorkout.exercises;
    }

    // Adapt base routine to user's reported injuries
    const hasKnee = activeInjuries.some((i) => (i.area || '').includes('knee'));
    const hasShoulder = activeInjuries.some((i) => (i.area || '').includes('shoulder'));
    const hasBack = activeInjuries.some(
      (i) => (i.area || '').includes('lumbar') || (i.area || '').includes('back')
    );

    if (hasShoulder) {
      return [
        { name: 'Overhead barbell press', pattern: 'Vertical Push' },
        { name: 'Incline Dumbbell Press (30°)', pattern: 'Horizontal Push' },
        { name: 'Chest-Supported Dumbbell Row', pattern: 'Horizontal Pull' },
        { name: 'Cable Lateral Raise', pattern: 'Isolation' },
        { name: 'Scapular Wall Slide with Roller', pattern: 'Rehab' }
      ];
    }

    if (hasBack) {
      return [
        { name: 'Conventional Barbell Deadlift', pattern: 'Hinge' },
        { name: 'Trap Bar Deadlift (High Handles)', pattern: 'Hinge' },
        { name: 'Standard Push-Up', pattern: 'Horizontal Push' },
        { name: 'Seated Cable Row', pattern: 'Horizontal Pull' },
        { name: 'Bird-Dog Spinal Hold', pattern: 'Core / Rehab' }
      ];
    }

    if (hasKnee) {
      return [
        { name: 'Walking lunge', pattern: 'Lunge' },
        { name: 'Barbell Back Squat', pattern: 'Squat' },
        { name: 'Leg Extension', pattern: 'Quad Isolation' },
        { name: 'Glute bridge', pattern: 'Hip Extension' },
        { name: 'Romanian deadlift', pattern: 'Hinge' }
      ];
    }

    // Clean baseline balanced session
    return [
      { name: 'Barbell Flat Bench Press', pattern: 'Horizontal Push' },
      { name: 'Romanian Deadlift (Barbell)', pattern: 'Hinge' },
      { name: 'Chest-Supported Dumbbell Row', pattern: 'Horizontal Pull' },
      { name: 'Box Squat (Neutral Stance)', pattern: 'Squat' },
      { name: 'RKC Hardstyle Plank', pattern: 'Core' }
    ];
  }, [activeWorkout, activeInjuries]);

  // Dynamically evaluate all exercises against actual active injuries
  const exercises = useMemo(() => {
    return baseExercises.map((e) => {
      const safety = evaluateExerciseSafety(e, activeInjuries);
      return {
        ...e,
        name: e.name,
        note: safety.reason,
        status: safety.status === 'SKIP' ? 'BLOCK' : safety.status,
        tagClass:
          safety.badgeClass ||
          (safety.status === 'block' || safety.status === 'SKIP'
            ? 'badge-block'
            : safety.status === 'review_required'
              ? 'badge-review'
              : safety.status === 'MODIFY'
                ? 'badge-modify'
                : 'badge-allow')
      };
    });
  }, [baseExercises, activeInjuries]);

  const { navigate } = useRouter();
  const { showToast } = useToast();

  const [selectedExercise, setSelectedExercise] = useState(() => {
    if (exercises.length > 0) return exercises[0].name;
    return 'Barbell Flat Bench Press';
  });

  const todayDate = new Date().toISOString().slice(0, 10);
  const draftSetsKey = user?.id ? `fh_${user.id}_today_draft_sets` : null;
  const readinessKey = user?.id ? `fh_${user.id}_readiness_${todayDate}` : null;
  const hydratedDraftKeyRef = useRef(draftSetsKey);

  const [loggedSets, setLoggedSets] = useState(() => {
    try {
      if (user?.id) {
        const stored = localStorage.getItem(`fh_${user.id}_today_draft_sets`);
        if (stored) return JSON.parse(stored);
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    hydratedDraftKeyRef.current = draftSetsKey;
    try {
      if (draftSetsKey) {
        const stored = localStorage.getItem(draftSetsKey);
        setLoggedSets(stored ? JSON.parse(stored) : []);
      } else {
        setLoggedSets([]);
      }
    } catch {
      setLoggedSets([]);
    }
  }, [draftSetsKey]);

  useEffect(() => {
    if (!draftSetsKey || hydratedDraftKeyRef.current !== draftSetsKey) return;
    try {
      localStorage.setItem(draftSetsKey, JSON.stringify(loggedSets));
    } catch {
      // Ignore storage quota errors
    }
  }, [draftSetsKey, loggedSets]);

  const [swappingIdx, setSwappingIdx] = useState(null);
  const [isReadinessExpanded, setIsReadinessExpanded] = useState(false);
  const [todayReadiness, setTodayReadiness] = useState(() => {
    try {
      if (user?.id) {
        const stored = localStorage.getItem(`fh_${user.id}_readiness_${todayDate}`);
        if (stored) return JSON.parse(stored);
      }
      return null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (readinessKey) {
        const stored = localStorage.getItem(readinessKey);
        setTodayReadiness(stored ? JSON.parse(stored) : null);
      } else {
        setTodayReadiness(null);
      }
    } catch {
      setTodayReadiness(null);
    }
  }, [readinessKey]);

  // Finish session modal state
  const [isFinishModalOpen, setIsFinishModalOpen] = useState(false);
  const [finishRpe, setFinishRpe] = useState(7.5);
  const [finishPainScore, setFinishPainScore] = useState(0);
  const [finishNotes, setFinishNotes] = useState('');
  const [isSubmittingFinish, setIsSubmittingFinish] = useState(false);

  // Compute session metrics
  const sessionMetrics = useMemo(() => {
    const totalVolume = loggedSets.reduce(
      (acc, s) => acc + (Number(s.weightKg) || 0) * (Number(s.reps) || 0),
      0
    );
    const totalReps = loggedSets.reduce((acc, s) => acc + (Number(s.reps) || 0), 0);
    return { totalVolume, totalReps, totalSets: loggedSets.length };
  }, [loggedSets]);

  const handleLogSet = (newSet) => {
    setLoggedSets((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        exerciseName: selectedExercise,
        setNumber: prev.length + 1,
        ...newSet
      }
    ]);
  };

  const handleDeleteSet = (setId) => {
    setLoggedSets((prev) =>
      prev.filter((s) => s.id !== setId).map((s, idx) => ({ ...s, setNumber: idx + 1 }))
    );
  };

  const handleSwapExercise = (index, replacementName) => {
    const updated = [...baseExercises];
    updated[index] = { ...updated[index], name: replacementName };
    if (activeWorkout) {
      const newWorkout = { ...activeWorkout, exercises: updated };
      setActiveWorkout(newWorkout);
      if (user?.id) {
        localStorage.setItem(`fh_${user.id}_active_workout`, JSON.stringify(newWorkout));
      }
    } else if (user?.id) {
      const customWorkout = {
        name: 'Daily Injury-Aware Training',
        durationMinutes: 40,
        exercises: updated
      };
      setActiveWorkout(customWorkout);
      localStorage.setItem(`fh_${user.id}_active_workout`, JSON.stringify(customWorkout));
    }
    setSelectedExercise(replacementName);
    setSwappingIdx(null);
    showToast(`✓ Swapped to safe alternative: ${replacementName}`);
  };

  const handleCompleteWorkout = async () => {
    setIsSubmittingFinish(true);
    const sessionName = activeWorkout?.name || 'Daily Injury-Aware Training';
    const duration = activeWorkout?.durationMinutes || 40;

    const completedSession = {
      id: `sess-hist-${Date.now()}`,
      name: sessionName,
      localDate: new Date().toISOString().slice(0, 10),
      startedAt: new Date(Date.now() - duration * 60000).toISOString(),
      finishedAt: new Date().toISOString(),
      durationMinutes: duration,
      status: 'completed',
      perceivedEffort: finishRpe,
      painReported: finishPainScore > 0,
      painScore: finishPainScore,
      painRegion: finishPainScore > 0 ? activeInjuries[0]?.name || 'Targeted Joint' : null,
      totalVolumeKg: sessionMetrics.totalVolume,
      totalSets: sessionMetrics.totalSets,
      totalReps: sessionMetrics.totalReps,
      notes: finishNotes.trim() || undefined,
      sets: loggedSets.map((s, idx) => ({
        exerciseName: s.exerciseName || selectedExercise,
        setIndex: idx + 1,
        isWarmup: Boolean(s.isWarmup),
        weightKg: Number(s.weightKg) || 0,
        reps: Number(s.reps) || 0,
        rpe: Number(s.rpe) || finishRpe
      }))
    };

    // 1. Persist to per-user local activity history (never global shared key)
    if (user?.id) {
      try {
        const historyKey = `fh_${user.id}_workout_history`;
        const existingRaw = localStorage.getItem(historyKey);
        const existing = existingRaw ? JSON.parse(existingRaw) : [];
        localStorage.setItem(historyKey, JSON.stringify([completedSession, ...existing]));
      } catch (e) {
        console.warn('Could not write to localStorage:', e);
      }
    }

    // 2. Post to backend API if online, or enqueue in IndexedDB for automatic replay
    const sessionPayload = {
      clientId:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `sess-${Date.now()}`,
      localDate: completedSession.localDate,
      perceivedEffort: finishRpe
    };

    const queueSessionOffline = async () => {
      if (typeof indexedDB === 'undefined') return;
      try {
        await enqueueTask({
          url: '/api/v1/sessions',
          method: 'POST',
          idempotencyKey: `finish-${completedSession.id}`,
          body: sessionPayload
        });
        window.dispatchEvent(new CustomEvent('fh-sync-updated'));
      } catch {
        // Already persisted in localStorage history
      }
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await queueSessionOffline();
    } else {
      try {
        const res = await fetch('/api/v1/sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': `finish-${completedSession.id}`
          },
          credentials: 'include',
          body: JSON.stringify(sessionPayload)
        });
        if (!res.ok && res.status >= 500) {
          await queueSessionOffline();
        }
      } catch {
        await queueSessionOffline();
      }
    }

    if (draftSetsKey) {
      try {
        localStorage.removeItem(draftSetsKey);
      } catch {
        // Ignore storage error
      }
    }
    setLoggedSets([]);

    setIsSubmittingFinish(false);
    setIsFinishModalOpen(false);
    showToast('✓ Workout session saved to Activity Ledger!');
    navigate('/history');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-28">
      {/* Editorial Headline + Live Focus Mode Toggle */}
      <div className="space-y-1">
        <div className="flex justify-between items-center text-[11px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
          <span>Active Session · {activeWorkout?.name || 'Daily Injury-Aware Training'}</span>
          <div className="flex items-center gap-2">
            <span>{activeWorkout?.durationMinutes || 40} min</span>
            <button
              type="button"
              onClick={() => setIsFocusMode((v) => !v)}
              aria-pressed={isFocusMode}
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition ${
                isFocusMode
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-700 border-stone-300 hover:border-stone-900'
              }`}
            >
              {isFocusMode ? 'Exit Focus' : 'Focus Mode'}
            </button>
          </div>
        </div>
        {!isFocusMode && (
          <>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight leading-tight">
              Train around it. <span className="text-[#D95338]">Today.</span>
            </h1>
            <p className="text-xs sm:text-sm text-stone-600">
              Your active sore spots dynamically steer this routine in real-time. Risky movements
              are modified or skipped automatically.
            </p>
          </>
        )}
      </div>

      {/* Collapsible Daily Readiness Bar */}
      {!isFocusMode && (
        <div className="bg-white border border-stone-200 rounded-[22px] px-4 py-3 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5 min-w-0">
              <span className="text-sm">⚡</span>
              <div className="truncate">
                <span className="text-xs font-extrabold text-stone-900">Daily Readiness</span>
                <span className="text-xs text-stone-500 ml-2 font-mono">
                  {todayReadiness?.recommendation
                    ? todayReadiness.recommendation.replace(/_/g, ' ').toUpperCase()
                    : 'Quick 3-tap check'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsReadinessExpanded((prev) => !prev)}
              className="text-xs font-bold text-[#D95338] hover:text-[#C2432B] px-2.5 py-1 rounded-full bg-stone-50 border border-stone-200 shrink-0 transition"
            >
              {isReadinessExpanded ? 'Hide' : todayReadiness ? 'Adjust' : 'Check in'}
            </button>
          </div>

          {isReadinessExpanded && (
            <div className="mt-4 pt-3 border-t border-stone-100">
              <ReadinessWidget
                todayDate={todayDate}
                existingReadiness={todayReadiness}
                onSave={async (data) => {
                  const evaluated = evaluateReadiness({
                    sleep: data.sleep,
                    soreness: data.soreness,
                    energy: data.energy
                  });
                  const savedRecord = { ...data, ...evaluated };
                  setTodayReadiness(savedRecord);
                  if (readinessKey) {
                    try {
                      localStorage.setItem(readinessKey, JSON.stringify(savedRecord));
                    } catch {
                      // Ignore storage quota error
                    }
                  }
                  try {
                    await checkupApi.readiness.submit(data);
                  } catch {
                    // Offline / local fallback already saved
                  }
                  showToast('✓ Daily readiness updated.');
                  return evaluated;
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Signature Workout Card Preview */}
      <div className="fh-lift bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-2xl relative space-y-5">
        {/* Card Header info */}
        <div className="flex justify-between items-center text-xs font-mono font-bold uppercase tracking-wider text-stone-500 pb-3 border-b border-stone-100">
          <span>Today · {activeWorkout?.name || 'Personalized Routine'}</span>
          <span>{activeWorkout?.durationMinutes || 40} min</span>
        </div>

        {/* Session Progress Bar (Rule 1 & Rule 2) */}
        <div
          className="fh-progress h-1.5 w-full bg-stone-100 rounded-full"
          aria-label="Session Progress"
        >
          <i
            className="bg-[#D95338] rounded-full"
            style={{
              '--p': Math.min(1, loggedSets.length / Math.max(1, exercises.length * 3))
            }}
          />
        </div>

        {/* Dynamic Injury Notice Banner (Rule 3: Safety UI stays still) */}
        {activeInjuries.length === 0 ? (
          <div className="fh-still flex items-center justify-between px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200/90 text-emerald-900 text-xs font-medium shadow-sm">
            <div className="flex items-center space-x-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                ✓
              </span>
              <span className="font-semibold text-emerald-950">
                Full Clearance · Zero Active Sore Spots Reported
              </span>
            </div>
            <button
              onClick={onUpdateInjury}
              className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline underline-offset-2 transition"
            >
              + Log Sore Spot
            </button>
          </div>
        ) : (
          <div className="fh-still space-y-2">
            {activeInjuries.map((inj) => (
              <div
                key={inj.id || inj.area}
                className="flex items-center justify-between px-4 py-3 rounded-2xl bg-orange-50 border border-orange-200/90 text-orange-900 text-xs font-medium shadow-sm"
              >
                <div className="flex items-center space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#D95338] text-white flex items-center justify-center font-bold text-xs">
                    !
                  </span>
                  <span className="font-semibold text-stone-900">
                    {inj.name || inj.area} · {inj.status || 'active'} · severity {inj.severity ?? 4}
                    /10
                  </span>
                </div>
                <button
                  onClick={onUpdateInjury}
                  className="text-xs font-bold text-[#D95338] hover:text-[#C2432B] underline underline-offset-2 transition"
                >
                  Update
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Exercise list with skip tags (Staggered entrance) */}
        <Stagger className="divide-y divide-stone-100">
          {exercises.map((ex, idx) => {
            const isFlagged = ex.status !== 'ALLOW' && ex.status !== 'allow';
            const alternatives =
              isFlagged && swappingIdx === idx ? getSafeAlternatives(ex, activeInjuries) : [];
            return (
              <div key={idx} className="py-1">
                <div
                  onClick={() => setSelectedExercise(ex.name)}
                  className={`fh-press py-3 px-3 flex items-center justify-between gap-2 rounded-xl cursor-pointer transition ${
                    selectedExercise === ex.name ? 'bg-stone-100/80 font-bold' : 'hover:bg-stone-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2 flex-wrap">
                      <span>{ex.name}</span>
                      {selectedExercise === ex.name && (
                        <span className="text-[10px] font-mono text-[#D95338] uppercase">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-500 mt-0.5">{ex.note}</div>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    {isFlagged && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSwappingIdx(swappingIdx === idx ? null : idx);
                        }}
                        data-testid={`swap-safe-${idx}`}
                        className="px-2.5 py-1 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-[10px] font-mono font-bold transition"
                      >
                        {swappingIdx === idx ? 'Close' : 'Swap Safe'}
                      </button>
                    )}
                    <span className={`fh-still ${ex.tagClass}`}>{ex.status}</span>
                  </div>
                </div>

                {isFlagged && swappingIdx === idx && (
                  <div className="mx-3 mb-2 p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500">
                      Safe ALLOW Alternatives
                    </div>
                    {alternatives.length === 0 ? (
                      <div className="text-xs text-stone-500">
                        No automatic ALLOW alternative found for this pattern. Check Library for
                        custom options.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {alternatives.map((alt) => (
                          <button
                            key={alt.id || alt.name}
                            type="button"
                            onClick={() => handleSwapExercise(idx, alt.name)}
                            className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-stone-300 hover:border-emerald-400 text-xs font-bold text-stone-800 transition"
                          >
                            {alt.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Stagger>

        {/* Dark Rehab Block Card */}
        <div
          onClick={onOpenRehabLogger}
          className="fh-press fh-lift cursor-pointer bg-stone-950 hover:bg-stone-900 transition text-white rounded-[20px] p-4 sm:p-5 flex items-center justify-between shadow-lg"
        >
          <div>
            <div className="font-extrabold text-sm sm:text-base">Rehab block · Phase 2</div>
            <div className="text-xs text-stone-400">
              Before your main lifts · 3 targeted exercises
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs font-mono font-bold text-stone-300">8 min</span>
            <span className="text-xs px-3 py-1.5 rounded-full bg-stone-800 hover:bg-stone-700 text-white font-bold transition">
              Start Rehab →
            </span>
          </div>
        </div>
      </div>

      {/* Active Exercise Fast Logger Card */}
      <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Current Movement
            </span>
            <h3 className="text-lg font-extrabold text-stone-900">{selectedExercise}</h3>
          </div>
          <span className="text-xs px-3 py-1 rounded-full bg-stone-100 text-stone-800 font-mono font-bold border border-stone-200">
            {loggedSets.length} sets logged
          </span>
        </div>

        <FastSetLogger
          exerciseName={selectedExercise}
          previousSet={loggedSets[loggedSets.length - 1]}
          onLogSet={handleLogSet}
        />

        {loggedSets.length > 0 && (
          <div className="pt-2">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="bg-stone-50 text-stone-400 uppercase font-mono">
                <tr>
                  <th className="p-2">Set</th>
                  <th className="p-2">Weight</th>
                  <th className="p-2">Reps</th>
                  <th className="p-2">RPE</th>
                  <th className="p-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {loggedSets.map((s) => (
                  <tr key={s.id}>
                    <td className="p-2 font-bold">{s.setNumber}</td>
                    <td className="p-2 font-semibold text-[#D95338]">{s.weightKg} kg</td>
                    <td className="p-2">{s.reps}</td>
                    <td className="p-2 text-stone-500">{s.rpe ?? '-'}</td>
                    <td className="p-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(s.id)}
                        aria-label={`Remove set ${s.setNumber}`}
                        className="text-stone-400 hover:text-rose-600 font-bold px-1.5 py-0.5 rounded transition"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Finish Workout CTA Card */}
        <div className="pt-4 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-stone-500 font-mono">
            <span>{sessionMetrics.totalSets} sets logged</span>
            <span className="mx-1.5">•</span>
            <span className="font-bold text-stone-900">
              {sessionMetrics.totalVolume.toLocaleString()} kg total volume
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsFinishModalOpen(true)}
            className="px-6 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-xs sm:text-sm transition shadow-md flex items-center justify-center space-x-2"
          >
            <span>✓</span>
            <span>Finish & Record Workout →</span>
          </button>
        </div>
      </div>

      {/* Side Tools Collapsible */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <RestTimer initialSeconds={90} />
        <PlateCalculator initialWeight={80} />
      </div>

      {/* Finish Session Confirmation Modal */}
      {isFinishModalOpen && (
        <div className="fh-modal-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="fh-modal-in bg-white rounded-[28px] border-2 border-stone-900 max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#D95338] tracking-wider">
                  Session Wrap-Up
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-0.5">
                  Complete & Save Workout
                </h3>
              </div>
              <button
                onClick={() => setIsFinishModalOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-900 font-bold flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>

            {/* Quick Metrics Recap */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Total Sets
                </div>
                <div className="text-lg font-black text-stone-900">{sessionMetrics.totalSets}</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Total Volume
                </div>
                <div className="text-lg font-black text-[#D95338]">
                  {sessionMetrics.totalVolume.toLocaleString()} kg
                </div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Duration
                </div>
                <div className="text-lg font-black text-stone-900">
                  {activeWorkout?.durationMinutes || 40} min
                </div>
              </div>
            </div>

            {/* Perceived Effort (RPE) */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <label className="font-bold text-stone-700 uppercase tracking-wider text-[11px]">
                  Perceived Effort (RPE)
                </label>
                <span className="font-mono font-extrabold text-stone-900 bg-stone-100 px-2 py-0.5 rounded">
                  {finishRpe} / 10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={finishRpe}
                onChange={(e) => setFinishRpe(parseFloat(e.target.value))}
                className="w-full accent-[#D95338] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-stone-400">
                <span>1 - Very Light</span>
                <span>7.5 - Challenging</span>
                <span>10 - Maximal</span>
              </div>
            </div>

            {/* Post-Workout Pain Rating */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <label className="font-bold text-stone-700 uppercase tracking-wider text-[11px]">
                  Pain / Soreness Sensation Check
                </label>
                <span
                  className={`font-mono font-extrabold px-2 py-0.5 rounded ${finishPainScore === 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}
                >
                  {finishPainScore === 0
                    ? '0 / 10 (Pain Free)'
                    : `${finishPainScore} / 10 Sensation`}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="1"
                value={finishPainScore}
                onChange={(e) => setFinishPainScore(parseInt(e.target.value, 10))}
                className="w-full accent-stone-900 cursor-pointer"
              />
              <p className="text-[11px] text-stone-400">
                {finishPainScore === 0
                  ? '✓ Excellent — No flare-ups or irritation detected.'
                  : '⚠ Note: Any score >= 3 will automatically advise lighter volume or recovery adjustments.'}
              </p>
            </div>

            {/* Reflection Notes */}
            <div className="space-y-1">
              <label className="block font-bold text-stone-700 uppercase tracking-wider text-[11px]">
                Post-Workout Reflection (Optional)
              </label>
              <textarea
                rows={2}
                value={finishNotes}
                onChange={(e) => setFinishNotes(e.target.value)}
                placeholder="e.g., Felt great on incline presses, shoulder was fully stable."
                className="w-full p-2.5 rounded-xl border border-stone-200 text-xs bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-2 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setIsFinishModalOpen(false)}
                className="px-4 py-2.5 rounded-full text-xs font-bold text-stone-500 hover:text-stone-900 transition"
              >
                Keep Lifting
              </button>
              <button
                type="button"
                disabled={isSubmittingFinish}
                onClick={handleCompleteWorkout}
                className="px-6 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-extrabold text-xs transition shadow-md"
              >
                {isSubmittingFinish ? 'Recording...' : 'Save to Activity Ledger →'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
