import React, { useState } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export const PERIODIZED_PROGRAMS = [
  {
    id: 'prog-fullbody-foundations',
    name: 'Full Body Foundations',
    subtitle: 'Compound Mastery & Structural Balance',
    durationWeeks: 8,
    frequencyDaysPerWeek: 3,
    level: 'Beginner to Intermediate',
    equipment: 'Full Gym (Barbell, Dumbbell, Cables)',
    badge: 'Core Program',
    description:
      'A structured 8-week periodized foundation based on published research focused on primary compound movement mechanics, posture endurance, and balanced full-body symmetry.',
    phases: [
      {
        name: 'Phase 1: Motor Patterning & Accumulation',
        weeks: 'Weeks 1–4',
        focus: 'Controlled tempo (3-1-1-0), 8–10 rep ranges, establishing baselines.'
      },
      {
        name: 'Phase 2: Progressive Overload & Density',
        weeks: 'Weeks 5–7',
        focus: 'Systematic 2.5–5% load progressions, 6–8 rep strength focus.'
      },
      {
        name: 'Phase 3: Realization & Deload',
        weeks: 'Week 8',
        focus: 'Fatigue dissipation, testing 5-rep targets, joint recovery.'
      }
    ],
    schedule: [
      { day: 'Day 1', label: 'Workout A: Squat & Horizontal Push/Pull', duration: '50 min' },
      { day: 'Day 2', label: 'Rest & Mobility Recovery', duration: '20 min' },
      { day: 'Day 3', label: 'Workout B: Hinge & Vertical Push/Pull', duration: '50 min' },
      { day: 'Day 4', label: 'Rest', duration: '0 min' },
      { day: 'Day 5', label: 'Workout C: Full Body Hypertrophy & Core', duration: '45 min' },
      { day: 'Day 6', label: 'Active Recovery & Stretching', duration: '25 min' },
      { day: 'Day 7', label: 'Rest', duration: '0 min' }
    ]
  },
  {
    id: 'prog-upper-lower',
    name: 'Upper / Lower Hypertrophy Wave',
    subtitle: 'Dedicated Volume & Antagonist Balance',
    durationWeeks: 10,
    frequencyDaysPerWeek: 4,
    level: 'Intermediate',
    equipment: 'Full Gym',
    badge: 'Hypertrophy',
    description:
      'A 4-day split alternating heavy upper compound work with joint-conscious lower volume, delivering optimal weekly frequency without systemic overtraining.',
    phases: [
      {
        name: 'Phase 1: Base Volume',
        weeks: 'Weeks 1–3',
        focus: '12–14 weekly sets per muscle group, moderate RPE 7.'
      },
      {
        name: 'Phase 2: Intensity Ramp',
        weeks: 'Weeks 4–7',
        focus: '10–12 sets, higher RPE 8–8.5, antagonist superset pairing.'
      },
      {
        name: 'Phase 3: Overreach & Peak',
        weeks: 'Weeks 8–9',
        focus: 'Drop sets and rest-pause density.'
      },
      {
        name: 'Phase 4: Deload',
        weeks: 'Week 10',
        focus: '50% volume reduction to regenerate connective tissue.'
      }
    ],
    schedule: [
      { day: 'Monday', label: 'Upper Heavy: Bench, Rows & Delts', duration: '55 min' },
      { day: 'Tuesday', label: 'Lower Quad & Knee-Friendly Squat', duration: '50 min' },
      { day: 'Wednesday', label: 'Rest & Active Core', duration: '20 min' },
      {
        day: 'Thursday',
        label: 'Upper Volume: Incline Press, Lat Pulldowns & Arms',
        duration: '50 min'
      },
      { day: 'Friday', label: 'Lower Posterior Chain: RDLs, Glutes & Calves', duration: '50 min' },
      { day: 'Saturday', label: 'Rest', duration: '0 min' },
      { day: 'Sunday', label: 'Rest & Foam Rolling', duration: '20 min' }
    ]
  },
  {
    id: 'prog-posterior-basics',
    name: 'Posterior Chain Basics',
    subtitle: 'Low-Shear Spinal Protection & Glute Activation',
    durationWeeks: 6,
    frequencyDaysPerWeek: 3,
    level: 'All Levels',
    equipment: 'Dumbbells, Cables & Trap Bar',
    badge: 'Spine Safe',
    description:
      'Specifically engineered to bulletproof hamstrings, glutes, and upper back without axial lumbar compressive loading. Ideal for desk workers and injury-conscious lifters.',
    phases: [
      {
        name: 'Phase 1: Pelvic Neutrality & Glute Waking',
        weeks: 'Weeks 1–3',
        focus: 'Isometrics, bird-dogs, hip hinges with zero spinal flexion.'
      },
      {
        name: 'Phase 2: Trap Bar & Horizontal Pulling',
        weeks: 'Weeks 4–6',
        focus: 'High-handle trap bar deadlifts, chest-supported rows, and suitcase carries.'
      }
    ],
    schedule: [
      { day: 'Day 1', label: 'Hinge Fundamentals & Upper Scapular Retraction', duration: '40 min' },
      { day: 'Day 2', label: 'Thoracic & Hip Mobility Flow', duration: '25 min' },
      {
        day: 'Day 3',
        label: 'Unilateral Posterior Chain & Anti-Rotation Core',
        duration: '45 min'
      },
      { day: 'Day 4', label: 'Rest', duration: '0 min' },
      { day: 'Day 5', label: 'Trap Bar Capacity & Grip Carries', duration: '40 min' },
      { day: 'Day 6', label: 'Gentle Walking & Decompression', duration: '30 min' },
      { day: 'Day 7', label: 'Rest', duration: '0 min' }
    ]
  },
  {
    id: 'prog-ppl-athletic',
    name: 'Push / Pull / Legs Athletic',
    subtitle: 'High-Frequency Triple Split',
    durationWeeks: 12,
    frequencyDaysPerWeek: 5,
    level: 'Intermediate to Advanced',
    equipment: 'Full Gym',
    badge: 'Athletic Split',
    description:
      'Systematic 3-way rotation targeting pushing muscles, pulling musculature, and lower body on dedicated days. Optimized for muscle hypertrophy and joint longevity.',
    phases: [
      {
        name: 'Block 1: Hypertrophy Accumulation',
        weeks: 'Weeks 1–4',
        focus: '10–12 rep range, 60s rest intervals, focus on mind-muscle connection.'
      },
      {
        name: 'Block 2: Strength Integration',
        weeks: 'Weeks 5–8',
        focus: '5–8 rep compound heavy work paired with high-rep isolation.'
      },
      {
        name: 'Block 3: Metabolic Density & Finisher Circuits',
        weeks: 'Weeks 9–11',
        focus: 'Supersets, myo-reps, and metabolic conditioning.'
      },
      {
        name: 'Block 4: Deload & Reset',
        weeks: 'Week 12',
        focus: 'Active recovery and restorative mobility.'
      }
    ],
    schedule: [
      { day: 'Monday', label: 'Push A: Chest, Shoulders & Triceps', duration: '55 min' },
      { day: 'Tuesday', label: 'Pull A: Upper Back, Lats & Biceps', duration: '55 min' },
      { day: 'Wednesday', label: 'Legs A: Squat Pattern & Calves', duration: '50 min' },
      { day: 'Thursday', label: 'Rest / Light Mobility', duration: '20 min' },
      { day: 'Friday', label: 'Push B: Incline & Lateral Deltoid Bias', duration: '50 min' },
      { day: 'Saturday', label: 'Pull B: Chest-Supported Rows & Arms', duration: '50 min' },
      { day: 'Sunday', label: 'Rest', duration: '0 min' }
    ]
  },
  {
    id: 'prog-joint-sparing-return',
    name: 'Joint-Sparing Return to Training',
    subtitle: 'Safe Transition from Rehab to Resistance',
    durationWeeks: 4,
    frequencyDaysPerWeek: 3,
    level: 'Post-Rehab / Reconditioning',
    equipment: 'Dumbbells, Bands & Machines',
    badge: 'Clinical Bridge',
    description:
      'Designed as a graduated bridge from physio rehab back to regular gym lifting. Uses conservative range-of-motion constraints and strictly sub-maximal pain thresholds (<= 2/10).',
    phases: [
      {
        name: 'Week 1: Pain-Free Range Mapping',
        weeks: 'Week 1',
        focus: 'Low loads, 15 reps, verifying zero post-exercise joint inflammation.'
      },
      {
        name: 'Week 2–3: Controlled Eccentric Loading',
        weeks: 'Weeks 2–3',
        focus: '3-second eccentric descents, pause isometrics at safe joint angles.'
      },
      {
        name: 'Week 4: Functional Graduation',
        weeks: 'Week 4',
        focus: 'Return-to-sport ladder stage testing and volume tolerance.'
      }
    ],
    schedule: [
      { day: 'Day 1', label: 'Upper Sparing & Scapulohumeral Rhythm', duration: '35 min' },
      { day: 'Day 2', label: 'Active Mobility & Hydration Walk', duration: '30 min' },
      { day: 'Day 3', label: 'Lower Joint-Decompression & Knee Sparing', duration: '35 min' },
      { day: 'Day 4', label: 'Rest', duration: '0 min' },
      { day: 'Day 5', label: 'Full Body Motor Control & Core Stiffness', duration: '35 min' },
      { day: 'Day 6', label: 'Gentle Stretching', duration: '20 min' },
      { day: 'Day 7', label: 'Rest', duration: '0 min' }
    ]
  },
  {
    id: 'prog-home-minimal',
    name: 'Dumbbell & Home Minimal Essentials',
    subtitle: 'Zero Commute, High Density Training',
    durationWeeks: 6,
    frequencyDaysPerWeek: 4,
    level: 'All Levels',
    equipment: 'Single Pair of Dumbbells & Mat',
    badge: 'Home Friendly',
    description:
      'Maximal stimulus from minimal equipment. Combines calisthenics, dumbbell multi-planar loading, and high-density supersets to deliver full-body conditioning at home.',
    phases: [
      {
        name: 'Phase 1: Calisthenics & Dumbbell Flow',
        weeks: 'Weeks 1–3',
        focus: 'Bodyweight control, tempo squats, and push-up progressions.'
      },
      {
        name: 'Phase 2: Density & Asymmetric Carries',
        weeks: 'Weeks 4–6',
        focus: 'Shorter rest (45s), suitcase carries, and single-leg stability.'
      }
    ],
    schedule: [
      { day: 'Monday', label: 'Upper Body Push & Pull Density', duration: '35 min' },
      { day: 'Tuesday', label: 'Lower Body Unilateral & Core', duration: '35 min' },
      { day: 'Wednesday', label: 'Active Rest / Mobility', duration: '20 min' },
      { day: 'Thursday', label: 'Full Body Tempo Conditioning', duration: '35 min' },
      { day: 'Friday', label: 'Core Compression & Posterior Chain', duration: '30 min' },
      { day: 'Saturday', label: 'Rest', duration: '0 min' },
      { day: 'Sunday', label: 'Rest', duration: '0 min' }
    ]
  }
];

export default function ProgramsPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const progKey = user?.id ? `fh_${user.id}_active_program_id` : null;

  const [activeProgramId, setActiveProgramId] = useState(() => {
    try {
      return (progKey && localStorage.getItem(progKey)) || 'prog-fullbody-foundations';
    } catch {
      return 'prog-fullbody-foundations';
    }
  });

  const [inspectingProgram, setInspectingProgram] = useState(null);
  const [filterLevel, setFilterLevel] = useState('ALL');

  const filteredPrograms = PERIODIZED_PROGRAMS.filter((p) => {
    if (filterLevel === 'ALL') return true;
    return p.level.toLowerCase().includes(filterLevel.toLowerCase());
  });

  const handleUseProgram = (program) => {
    setActiveProgramId(program.id);
    if (progKey) {
      try {
        localStorage.setItem(progKey, program.id);
        localStorage.setItem(`fh_${user.id}_active_program_name`, program.name);

        // Copy program routines into user's personal plans
        const savedKey = `fh_${user.id}_saved_routines`;
        const existing = JSON.parse(localStorage.getItem(savedKey) || '[]');
        const newRoutines = program.schedule
          .filter((s) => s.duration !== '0 min')
          .map((s, idx) => ({
            id: `routine-prog-${program.id}-${idx}-${Date.now()}`,
            name: `${program.name}: ${s.label}`,
            split: program.badge,
            durationMinutes: parseInt(s.duration, 10) || 45,
            equipment: program.equipment,
            badge: `${program.badge}`,
            description: `Personal copy from master program "${program.name}". ${program.description}`,
            origin: 'program_template',
            exercises: [
              {
                name: 'Cat-Cow Spinal Flow',
                pattern: 'Mobility',
                equipment: 'Bodyweight',
                sets: [{ type: 'Warm-up', reps: 10, weightKg: 0, restSeconds: 30 }]
              },
              {
                name: 'Barbell Flat Bench Press',
                pattern: 'Horizontal Push',
                equipment: 'Barbell',
                sets: [{ type: 'Working', reps: 8, weightKg: 60, restSeconds: 90 }]
              },
              {
                name: 'Chest-Supported Dumbbell Row',
                pattern: 'Horizontal Pull',
                equipment: 'Dumbbells',
                sets: [{ type: 'Working', reps: 10, weightKg: 22, restSeconds: 90 }]
              },
              {
                name: 'Box Squat (Neutral Stance)',
                pattern: 'Squat',
                equipment: 'Barbell',
                sets: [{ type: 'Working', reps: 10, weightKg: 70, restSeconds: 90 }]
              },
              {
                name: 'RKC Hardstyle Plank',
                pattern: 'Core',
                equipment: 'Bodyweight',
                sets: [{ type: 'Isometric', reps: 30, weightKg: 0, restSeconds: 60 }]
              }
            ]
          }));

        const combined = [...newRoutines, ...existing];
        localStorage.setItem(savedKey, JSON.stringify(combined));
      } catch {
        // Local storage fallback
      }
    }
    showToast(`✓ Copied "${program.name}" to My Plans! Customize in Workout Builder.`);
    if (inspectingProgram) setInspectingProgram(null);
    navigate('/workouts');
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Curated Periodized Reference Blocks
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">Program Library</h2>
          <p className="text-sm text-stone-600 mt-1 max-w-2xl">
            Read-only periodized master programs with progressive overload and planned deloads.
            Click <strong className="text-stone-800">"Use this Program"</strong> to copy routines to
            your personal Workout Builder.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/workouts')}
            className="px-4 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5"
          >
            <span>🏋️</span>
            <span>Go to My Plans →</span>
          </button>
        </div>
      </div>

      {/* Reference Program Notice */}
      <div className="p-4 rounded-2xl bg-stone-100/80 border border-stone-200/80 flex items-start space-x-3 text-xs text-stone-700 leading-relaxed">
        <span className="text-base text-stone-800 shrink-0">📖</span>
        <div>
          <span className="font-bold text-stone-900">Master Template Catalog:</span> These
          multi-week programs cannot be directly edited. When you click <em>"Use this Program"</em>,
          an editable personal copy is generated inside your <strong>Workout Builder</strong> where
          you can customize exercise selections and apply injury skips.
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs font-bold">
        {['ALL', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
          <button
            key={lvl}
            onClick={() => setFilterLevel(lvl)}
            className={`px-4 py-2 rounded-xl transition ${
              filterLevel === lvl
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}
          >
            {lvl === 'ALL' ? 'All Levels' : lvl}
          </button>
        ))}
      </div>

      {/* Program Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPrograms.map((prog) => {
          const isCurrentActive = activeProgramId === prog.id;
          return (
            <div
              key={prog.id}
              className={`bg-white border-2 rounded-[28px] p-6 shadow-sm flex flex-col justify-between transition hover:shadow-md ${
                isCurrentActive
                  ? 'border-emerald-600 ring-2 ring-emerald-600/20'
                  : 'border-stone-900'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-[10px] font-mono font-bold uppercase tracking-wider">
                    {prog.badge}
                  </span>
                  {isCurrentActive && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      Enrolled
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-xl font-extrabold text-stone-900 tracking-tight leading-snug">
                    {prog.name}
                  </h3>
                  <div className="text-xs text-stone-500 font-medium mt-0.5">{prog.subtitle}</div>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed">{prog.description}</p>

                {/* Metadata Pills */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-stone-100 font-mono text-stone-600">
                  <div className="bg-stone-50 p-2 rounded-xl">
                    <span className="block text-[9px] uppercase text-stone-400 font-bold">
                      Duration
                    </span>
                    <span className="font-bold text-stone-900">{prog.durationWeeks} Weeks</span>
                  </div>
                  <div className="bg-stone-50 p-2 rounded-xl">
                    <span className="block text-[9px] uppercase text-stone-400 font-bold">
                      Frequency
                    </span>
                    <span className="font-bold text-stone-900">
                      {prog.frequencyDaysPerWeek} Days / Wk
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-4 border-t border-stone-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspectingProgram(prog)}
                  className="flex-1 py-2.5 px-3 rounded-full border border-stone-300 hover:border-stone-900 text-stone-800 font-bold text-xs transition text-center"
                >
                  Inspect Syllabus
                </button>
                <button
                  type="button"
                  onClick={() => handleUseProgram(prog)}
                  className="py-2.5 px-4 rounded-full font-bold text-xs transition shadow-sm bg-stone-900 hover:bg-stone-800 text-white flex items-center gap-1.5"
                >
                  <span>📋</span>
                  <span>Use this Program</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Program Syllabus Inspection Modal */}
      {inspectingProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-stone-900">
            {/* Modal Header */}
            <div className="p-6 border-b border-stone-100 bg-[#FAF8F5] flex justify-between items-start">
              <div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Program Syllabus & Structure
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-0.5">
                  {inspectingProgram.name}
                </h3>
                <div className="text-xs text-stone-500 mt-0.5">
                  {inspectingProgram.durationWeeks} Weeks • {inspectingProgram.frequencyDaysPerWeek}{' '}
                  Days per week • {inspectingProgram.level}
                </div>
              </div>
              <button
                onClick={() => setInspectingProgram(null)}
                className="text-stone-400 hover:text-stone-900 p-1.5 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Equipment requirement */}
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                <span className="font-bold text-stone-900 block mb-0.5">Equipment Needed</span>
                <span className="text-stone-600">{inspectingProgram.equipment}</span>
              </div>

              {/* Periodized Phases */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-stone-900 text-sm uppercase font-mono tracking-wider">
                  Periodized Phases ({inspectingProgram.phases.length} Phases)
                </h4>
                <div className="space-y-2">
                  {inspectingProgram.phases.map((ph, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-white border border-stone-200 space-y-1"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-stone-900">{ph.name}</span>
                        <span className="font-mono text-[11px] text-[#D95338] font-bold">
                          {ph.weeks}
                        </span>
                      </div>
                      <p className="text-stone-600">{ph.focus}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Weekly Microcycle Schedule */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-stone-900 text-sm uppercase font-mono tracking-wider">
                  Sample Weekly Schedule
                </h4>
                <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 overflow-hidden bg-white">
                  {inspectingProgram.schedule.map((sc, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] font-bold text-stone-400 w-16">
                          {sc.day}
                        </span>
                        <span className="font-semibold text-stone-800">{sc.label}</span>
                      </div>
                      {sc.duration !== '0 min' && (
                        <span className="font-mono text-[11px] text-stone-500 shrink-0">
                          {sc.duration}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-stone-100 bg-[#FAF8F5] flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectingProgram(null)}
                className="px-4 py-2.5 rounded-full text-xs font-bold text-stone-600 hover:bg-stone-200 transition"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleUseProgram(inspectingProgram)}
                className="px-6 py-2.5 rounded-full text-xs font-bold bg-[#D95338] hover:bg-[#C2432B] text-white transition shadow-md flex items-center gap-1.5"
              >
                <span>📋</span>
                <span>Use this Program (Copy to My Plans) →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
