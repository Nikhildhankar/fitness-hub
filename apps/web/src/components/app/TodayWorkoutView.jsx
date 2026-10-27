import React, { useState } from 'react';
import { FastSetLogger } from '../FastSetLogger.jsx';
import { RestTimer } from '../RestTimer.jsx';
import { PlateCalculator } from '../PlateCalculator.jsx';

export default function TodayWorkoutView({
  onOpenPainModal,
  onOpenFlareUpModal,
  onOpenRehabLogger,
  onUpdateInjury,
}) {
  const [selectedExercise, setSelectedExercise] = useState('Back squat');
  const [loggedSets, setLoggedSets] = useState([
    { id: '1', setNumber: 1, weightKg: 60, reps: 10, rpe: 7, isWarmup: true },
    { id: '2', setNumber: 2, weightKg: 80, reps: 8, rpe: 8, isWarmup: false },
  ]);

  const exercises = [
    {
      name: 'Walking lunge',
      note: 'Loads the knee under bend',
      status: 'SKIP',
      tagClass: 'badge-skip',
    },
    {
      name: 'Back squat',
      note: 'Box squat instead',
      status: 'MODIFY',
      tagClass: 'badge-modify',
    },
    {
      name: 'Leg curl',
      note: 'Light and slow',
      status: 'WARN',
      tagClass: 'badge-warn',
    },
    {
      name: 'Glute bridge',
      note: 'Supports the knee',
      status: 'ALLOW',
      tagClass: 'badge-allow',
    },
    {
      name: 'Romanian deadlift',
      note: 'Hinge pattern',
      status: 'ALLOW',
      tagClass: 'badge-allow',
    },
  ];

  const handleLogSet = (newSet) => {
    setLoggedSets((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        setNumber: prev.length + 1,
        ...newSet,
      },
    ]);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-28">
      {/* Header Info */}
      <div className="flex justify-between items-center text-xs font-mono font-bold tracking-widest text-stone-500 uppercase">
        <span>Today · Lower Body</span>
        <span>42 min</span>
      </div>

      <h1 className="text-4xl font-extrabold text-stone-900 tracking-tight">
        Train around it.
      </h1>

      {/* Injury Notice Banner (Page 5) */}
      <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-orange-100/70 border border-orange-200 text-stone-900 shadow-sm">
        <div className="flex items-center space-x-2.5">
          <span className="w-5 h-5 rounded-full bg-[#D95338] text-white flex items-center justify-center font-bold text-xs">
            !
          </span>
          <span className="text-xs sm:text-sm font-semibold">
            Right knee · recovering · sev 4
          </span>
        </div>
        <button
          onClick={onUpdateInjury}
          className="text-xs font-bold text-[#D95338] hover:text-[#C2432B] underline underline-offset-2 transition"
        >
          Update
        </button>
      </div>

      {/* Dark Rehab Block Card (Page 5) */}
      <div
        onClick={onOpenRehabLogger}
        className="cursor-pointer bg-stone-950 hover:bg-stone-900 transition text-white rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-md"
      >
        <div>
          <div className="font-bold text-sm sm:text-base">Rehab block · Phase 2</div>
          <div className="text-xs text-stone-400">Before your main lifts</div>
        </div>
        <div className="flex items-center space-x-3">
          <span className="text-xs font-mono font-semibold text-stone-300">8 min</span>
          <span className="text-xs px-2.5 py-1 rounded-full bg-stone-800 text-stone-200 font-medium">Start →</span>
        </div>
      </div>

      {/* Exercise Rows with Skip Engine Tags (Page 5) */}
      <div className="bg-white border border-stone-200 rounded-2xl divide-y divide-stone-100 shadow-sm overflow-hidden">
        {exercises.map((ex, idx) => (
          <div
            key={idx}
            onClick={() => setSelectedExercise(ex.name)}
            className={`p-4 sm:p-5 flex items-center justify-between cursor-pointer transition ${
              selectedExercise === ex.name ? 'bg-stone-50' : 'hover:bg-stone-50/60'
            }`}
          >
            <div>
              <div className="font-bold text-stone-900 text-sm sm:text-base">{ex.name}</div>
              <div className="text-xs text-stone-500 mt-0.5">{ex.note}</div>
            </div>
            <span className={ex.tagClass}>{ex.status}</span>
          </div>
        ))}
      </div>

      {/* Active Exercise Fast Logger Drawer / Accordion */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-stone-100">
          <div>
            <h3 className="text-sm font-bold text-stone-900">{selectedExercise}</h3>
            <p className="text-xs text-stone-500">Log sets with previous weight prefilled</p>
          </div>
          <span className="text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-700 font-mono">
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
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {loggedSets.map((s) => (
                  <tr key={s.id}>
                    <td className="p-2 font-bold">{s.setNumber}</td>
                    <td className="p-2 font-semibold text-[#D95338]">{s.weightKg} kg</td>
                    <td className="p-2">{s.reps}</td>
                    <td className="p-2 text-stone-500">{s.rpe ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Side Tools Collapsible */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <RestTimer initialSeconds={90} />
        <PlateCalculator initialWeight={80} />
      </div>

      {/* Floating Burnt Orange ! Pain Button (Page 5) */}
      <div className="fixed bottom-24 right-5 sm:right-8 z-40">
        <button
          onClick={onOpenPainModal}
          className="flex items-center space-x-2 px-5 py-3 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-extrabold text-sm shadow-xl shadow-[#D95338]/30 transition transform hover:scale-105"
        >
          <span className="text-base">!</span>
          <span>Pain</span>
        </button>
      </div>
    </div>
  );
}
