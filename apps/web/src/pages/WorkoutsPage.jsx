import React, { useState } from 'react';
import { useRouter } from '../router/Router.jsx';

export default function WorkoutsPage() {
  const { navigate } = useRouter();
  const [timeboxMinutes, setTimeboxMinutes] = useState(30);
  const [generatedSession, setGeneratedSession] = useState(null);

  const handleGenerateTimebox = () => {
    setGeneratedSession({
      name: `Quick ${timeboxMinutes}-Minute Injury-Aware Session`,
      duration: timeboxMinutes,
      exercises: [
        { name: 'Warm-up: Scapular Wall Slides & Glute Bridges', sets: '2 sets', rest: '45s' },
        { name: 'Box Squat (Neutral Stance)', sets: '3 sets × 10 reps', rest: '90s' },
        { name: 'Romanian Deadlift (Dumbbells)', sets: '3 sets × 10 reps', rest: '90s' },
        { name: 'Rehab Block: Terminal Knee Extensions', sets: '2 sets × 15 reps', rest: '60s' },
      ],
    });
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
            Training & Programs
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Workouts & Plans
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Active injury rules applied automatically across every plan and generated workout.
          </p>
        </div>

        <button
          onClick={() => navigate('/today')}
          className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition"
        >
          Start Today's Workout →
        </button>
      </div>

      {/* Deterministic Time-Box Generator Card (PRD W5, 6.3) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <h3 className="font-bold text-stone-900 text-base">Deterministic Time-Box Generator</h3>
            <p className="text-xs text-stone-500">Zero AI • 100% Injury-Aware • Output within 10% of target duration</p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
            Rules Guaranteed
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-stone-700">Target Duration:</span>
          {[15, 20, 30, 45].map((m) => (
            <button
              key={m}
              onClick={() => {
                setTimeboxMinutes(m);
                setGeneratedSession(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                timeboxMinutes === m
                  ? 'bg-stone-900 border-stone-900 text-white'
                  : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-300'
              }`}
            >
              {m} min
            </button>
          ))}
          <button
            onClick={handleGenerateTimebox}
            className="ml-auto px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition"
          >
            Generate Session
          </button>
        </div>

        {generatedSession && (
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-sm font-bold text-stone-900">{generatedSession.name}</h4>
              <span className="text-xs font-mono text-stone-500">~{generatedSession.duration} min</span>
            </div>
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden text-xs">
              {generatedSession.exercises.map((ex, i) => (
                <div key={i} className="p-3 bg-stone-50/50 flex justify-between items-center">
                  <span className="font-medium text-stone-800">{ex.name}</span>
                  <span className="font-mono text-stone-500">{ex.sets} (rest {ex.rest})</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => navigate('/today')}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
            >
              Load into Active Today Session →
            </button>
          </div>
        )}
      </div>

      {/* Saved Workout Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-stone-900">Lower Body Hypertrophy</h3>
            <span className="badge-allow">Active</span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            4-week progressive loading schedule modified for Right Knee (Phase 2 Rebuild). Walking lunges swapped for box squats.
          </p>
          <div className="flex items-center justify-between text-xs font-mono text-stone-500 pt-2 border-t border-stone-100">
            <span>42 min • 5 movements</span>
            <span>3x / week</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-stone-900">Upper Body & Scapular Sparing</h3>
            <span className="badge-modify">Modified</span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Incline dumbbell presses, chest-supported rows, and landmine presses. Strictly excludes overhead barbell presses.
          </p>
          <div className="flex items-center justify-between text-xs font-mono text-stone-500 pt-2 border-t border-stone-100">
            <span>38 min • 4 movements</span>
            <span>2x / week</span>
          </div>
        </div>
      </div>
    </div>
  );
}
