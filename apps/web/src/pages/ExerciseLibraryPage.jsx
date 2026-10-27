import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const SAMPLE_EXERCISES = [
  {
    id: 'ex-1',
    name: 'Walking Lunge',
    pattern: 'Lunge',
    muscles: ['Quadriceps', 'Glutes'],
    equipment: 'Dumbbells',
    bodyRegions: ['knee_r', 'knee_l', 'hip_r'],
    status: 'SKIP',
    reason: 'Deep loaded knee flexion under load aggravates active patellar tendon healing.',
    tagClass: 'badge-skip',
  },
  {
    id: 'ex-2',
    name: 'Back Squat',
    pattern: 'Squat',
    muscles: ['Quadriceps', 'Glutes'],
    equipment: 'Barbell',
    bodyRegions: ['knee_r', 'lower_back'],
    status: 'MODIFY',
    reason: 'Limit depth to 90 degrees or swap to Box Squat to reduce shear force.',
    tagClass: 'badge-modify',
  },
  {
    id: 'ex-3',
    name: 'Leg Curl',
    pattern: 'Knee Flexion',
    muscles: ['Hamstrings'],
    equipment: 'Machine',
    bodyRegions: ['knee_r', 'knee_l'],
    status: 'WARN',
    reason: 'Permitted with light, controlled tempo. Stop immediately if discomfort bites.',
    tagClass: 'badge-warn',
  },
  {
    id: 'ex-4',
    name: 'Glute Bridge',
    pattern: 'Hinge / Extension',
    muscles: ['Glutes', 'Hamstrings'],
    equipment: 'Bodyweight',
    bodyRegions: ['hip_r', 'hip_l'],
    status: 'ALLOW',
    reason: 'Safe hip extension without direct knee patellofemoral loading.',
    tagClass: 'badge-allow',
  },
  {
    id: 'ex-5',
    name: 'Romanian Deadlift',
    pattern: 'Hinge',
    muscles: ['Hamstrings', 'Glutes'],
    equipment: 'Barbell',
    bodyRegions: ['hip_r', 'lower_back'],
    status: 'ALLOW',
    reason: 'Hinge pattern keeps the knee joint quiet and strengthens posterior chain.',
    tagClass: 'badge-allow',
  },
  {
    id: 'ex-6',
    name: 'Overhead Barbell Press',
    pattern: 'Vertical Push',
    muscles: ['Deltoids', 'Triceps'],
    equipment: 'Barbell',
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    status: 'WARN',
    reason: 'Safe for knee; verify shoulder clearance before adding load.',
    tagClass: 'badge-warn',
  },
  {
    id: 'ex-7',
    name: 'Chest Supported Dumbbell Row',
    pattern: 'Horizontal Pull',
    muscles: ['Upper Back', 'Latissimus Dorsi'],
    equipment: 'Dumbbells',
    bodyRegions: ['upper_back'],
    status: 'ALLOW',
    reason: 'Supported torso removes spinal loading and knee stress completely.',
    tagClass: 'badge-allow',
  },
];

export default function ExerciseLibraryPage() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filtered = SAMPLE_EXERCISES.filter((ex) => {
    const matchesSearch =
      ex.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ex.pattern.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ex.muscles.some((m) => m.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      filterStatus === 'ALL' || ex.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
          Catalog & Taxonomy
        </div>
        <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
          Exercise Library
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Every exercise dynamically evaluated against active injury rules for{' '}
          <span className="font-bold text-[#D95338]">
            {user?.activeInjuries?.[0]?.name || 'Your Profile'}
          </span>
          .
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            placeholder="Search exercise, muscle, or pattern..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
          />
          <span className="absolute left-3 top-2.5 text-stone-400 text-sm">🔍</span>
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
          {['ALL', 'ALLOW', 'MODIFY', 'WARN', 'SKIP'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                filterStatus === st
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Exercises List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((ex) => (
          <div
            key={ex.id}
            className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-bold text-stone-900 text-base">{ex.name}</h3>
                  <div className="text-xs text-stone-500 font-mono">
                    {ex.pattern} • {ex.equipment}
                  </div>
                </div>
                <span className={ex.tagClass}>{ex.status}</span>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {ex.muscles.map((m, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-600"
                  >
                    {m}
                  </span>
                ))}
              </div>

              <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                <span className="font-bold text-stone-800">Injury Rule: </span>
                {ex.reason}
              </p>
            </div>

            <div className="pt-2 flex justify-between items-center text-[11px] font-mono text-stone-400 border-t border-stone-100">
              <span>Verified by Clinical Physio</span>
              <span className="hover:text-stone-900 cursor-pointer">View Cues & Mistakes →</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
