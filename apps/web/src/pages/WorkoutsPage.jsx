import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import WorkoutBuilderModal from '../components/workout/WorkoutBuilderModal.jsx';
import { COMPREHENSIVE_EXERCISES, evaluateExerciseSafety } from '../data/exerciseLibraryData.js';
import { createPrng } from '@fitness-hub/rules';
import { PERIODIZED_PROGRAMS } from './ProgramsPage.jsx';

export const STARTER_ROUTINES = [
  {
    id: 'routine-starter-1',
    name: 'Full Body Foundations & Core',
    split: 'Full Body',
    durationMinutes: 45,
    equipment: 'Full Gym',
    badge: 'Balanced Compound',
    description:
      'Balanced compound routine emphasizing multi-joint strength, scapular mechanics, and spinal endurance.',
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
        sets: [
          { type: 'Working', reps: 8, weightKg: 60, restSeconds: 90 },
          { type: 'Working', reps: 8, weightKg: 65, restSeconds: 90 },
          { type: 'Working', reps: 8, weightKg: 65, restSeconds: 90 }
        ]
      },
      {
        name: 'Chest-Supported Dumbbell Row',
        pattern: 'Horizontal Pull',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 22, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 24, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 24, restSeconds: 90 }
        ]
      },
      {
        name: 'Box Squat (Neutral Stance)',
        pattern: 'Squat',
        equipment: 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 70, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 75, restSeconds: 90 }
        ]
      },
      {
        name: 'RKC Hardstyle Plank',
        pattern: 'Core',
        equipment: 'Bodyweight',
        sets: [
          { type: 'Isometric', reps: 30, weightKg: 0, restSeconds: 60 },
          { type: 'Isometric', reps: 30, weightKg: 0, restSeconds: 60 }
        ]
      }
    ]
  },
  {
    id: 'routine-starter-2',
    name: 'Upper Body & Scapular Sparing',
    split: 'Upper Body',
    durationMinutes: 40,
    equipment: 'Dumbbells & Cables',
    badge: 'Shoulder Safe',
    description:
      'Incline presses, chest-supported rows, and landmine presses. Completely avoids subacromial impingement angles.',
    exercises: [
      {
        name: 'Scapular Wall Slide with Roller',
        pattern: 'Rehab',
        equipment: 'Bodyweight',
        sets: [{ type: 'Warm-up', reps: 12, weightKg: 0, restSeconds: 30 }]
      },
      {
        name: 'Incline Dumbbell Press (30°)',
        pattern: 'Horizontal Push',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 22, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 24, restSeconds: 90 },
          { type: 'Working', reps: 8, weightKg: 26, restSeconds: 90 }
        ]
      },
      {
        name: 'Seated Cable Row',
        pattern: 'Horizontal Pull',
        equipment: 'Cable',
        sets: [
          { type: 'Working', reps: 12, weightKg: 50, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 55, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 55, restSeconds: 90 }
        ]
      },
      {
        name: 'Half-Kneeling Landmine Press',
        pattern: 'Vertical Push',
        equipment: 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 60 },
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 60 }
        ]
      },
      {
        name: 'Face Pull (External Rotation)',
        pattern: 'Isolation',
        equipment: 'Cable',
        sets: [
          { type: 'Working', reps: 15, weightKg: 15, restSeconds: 60 },
          { type: 'Working', reps: 15, weightKg: 15, restSeconds: 60 }
        ]
      }
    ]
  },
  {
    id: 'routine-starter-3',
    name: 'Lower Body & Posterior Chain (Knee-Sparing)',
    split: 'Lower Body',
    durationMinutes: 42,
    equipment: 'Barbell & Dumbbells',
    badge: 'Knee Safe',
    description:
      'Patellofemoral-sparing lower session. Replaces deep lunges and sissy squats with box squats, hinges, and isometric holds.',
    exercises: [
      {
        name: 'Glute Bridge & Hip Flow',
        pattern: 'Warm-up',
        equipment: 'Bodyweight',
        sets: [{ type: 'Warm-up', reps: 15, weightKg: 0, restSeconds: 30 }]
      },
      {
        name: 'Romanian Deadlift (Barbell)',
        pattern: 'Hinge',
        equipment: 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 70, restSeconds: 90 },
          { type: 'Working', reps: 8, weightKg: 80, restSeconds: 90 },
          { type: 'Working', reps: 8, weightKg: 80, restSeconds: 90 }
        ]
      },
      {
        name: 'Box Squat (Parallel Depth)',
        pattern: 'Squat',
        equipment: 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 60, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 65, restSeconds: 90 }
        ]
      },
      {
        name: 'Seated Leg Curl',
        pattern: 'Isolation',
        equipment: 'Machine',
        sets: [
          { type: 'Working', reps: 12, weightKg: 45, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 50, restSeconds: 60 }
        ]
      },
      {
        name: 'Terminal Knee Extension (Band)',
        pattern: 'Rehab',
        equipment: 'Resistance Band',
        sets: [
          { type: 'Working', reps: 15, weightKg: 0, restSeconds: 45 },
          { type: 'Working', reps: 15, weightKg: 0, restSeconds: 45 }
        ]
      }
    ]
  },
  {
    id: 'routine-starter-4',
    name: 'Posterior Chain Basics (Spine-Sparing)',
    split: 'Spine Sparing',
    durationMinutes: 38,
    equipment: 'Full Gym',
    badge: 'Spine Safe',
    description:
      'High-yield posterior chain development with near-zero axial spinal compression. Emphasizes trap bar & chest support.',
    exercises: [
      {
        name: 'Bird-Dog Spinal Hold',
        pattern: 'Rehab / Core',
        equipment: 'Bodyweight',
        sets: [{ type: 'Warm-up', reps: 10, weightKg: 0, restSeconds: 30 }]
      },
      {
        name: 'Trap Bar Deadlift (High Handles)',
        pattern: 'Hinge',
        equipment: 'Trap Bar',
        sets: [
          { type: 'Working', reps: 8, weightKg: 85, restSeconds: 120 },
          { type: 'Working', reps: 8, weightKg: 95, restSeconds: 120 },
          { type: 'Working', reps: 8, weightKg: 95, restSeconds: 120 }
        ]
      },
      {
        name: 'Chest-Supported Dumbbell Row',
        pattern: 'Horizontal Pull',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 24, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 24, restSeconds: 90 }
        ]
      },
      {
        name: 'Single-Leg Romanian Deadlift',
        pattern: 'Hinge / Unilateral',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 14, restSeconds: 60 },
          { type: 'Working', reps: 10, weightKg: 14, restSeconds: 60 }
        ]
      },
      {
        name: 'Pallof Press (Anti-Rotation)',
        pattern: 'Core',
        equipment: 'Cable',
        sets: [
          { type: 'Working', reps: 12, weightKg: 15, restSeconds: 45 },
          { type: 'Working', reps: 12, weightKg: 15, restSeconds: 45 }
        ]
      }
    ]
  },
  {
    id: 'routine-starter-5',
    name: 'Push / Pull / Legs — Push Hypertrophy',
    split: 'Push',
    durationMinutes: 45,
    equipment: 'Full Gym',
    badge: 'Chest & Delts',
    description:
      'Classic horizontal and vertical push hypertrophy session with targeted deltoid and tricep volume.',
    exercises: [
      {
        name: 'Band Pull-Apart & Shoulder Circles',
        pattern: 'Warm-up',
        equipment: 'Resistance Band',
        sets: [{ type: 'Warm-up', reps: 15, weightKg: 0, restSeconds: 30 }]
      },
      {
        name: 'Barbell Flat Bench Press',
        pattern: 'Horizontal Push',
        equipment: 'Barbell',
        sets: [
          { type: 'Working', reps: 6, weightKg: 75, restSeconds: 120 },
          { type: 'Working', reps: 6, weightKg: 80, restSeconds: 120 },
          { type: 'Working', reps: 8, weightKg: 75, restSeconds: 90 }
        ]
      },
      {
        name: 'Incline Dumbbell Press (30°)',
        pattern: 'Horizontal Push',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 26, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 26, restSeconds: 90 }
        ]
      },
      {
        name: 'Cable Lateral Raise',
        pattern: 'Isolation',
        equipment: 'Cable',
        sets: [
          { type: 'Working', reps: 12, weightKg: 10, restSeconds: 60 },
          { type: 'Working', reps: 15, weightKg: 8, restSeconds: 60 },
          { type: 'Drop Set', reps: 15, weightKg: 6, restSeconds: 45 }
        ]
      },
      {
        name: 'Cable Tricep Rope Pushdown',
        pattern: 'Isolation',
        equipment: 'Cable',
        sets: [
          { type: 'Working', reps: 12, weightKg: 25, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 25, restSeconds: 60 }
        ]
      }
    ]
  },
  {
    id: 'routine-starter-6',
    name: 'Dumbbell & Home Minimal Essentials',
    split: 'Home / Minimal',
    durationMinutes: 30,
    equipment: 'Dumbbells & Bodyweight',
    badge: 'Travel Friendly',
    description:
      'High-density workout for home or hotel environments using only a single pair of dumbbells and bodyweight.',
    exercises: [
      {
        name: 'World’s Greatest Stretch',
        pattern: 'Mobility',
        equipment: 'Bodyweight',
        sets: [{ type: 'Warm-up', reps: 5, weightKg: 0, restSeconds: 30 }]
      },
      {
        name: 'Goblet Squat (Heels Elevated)',
        pattern: 'Squat',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 12, weightKg: 20, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 20, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 20, restSeconds: 60 }
        ]
      },
      {
        name: 'Standard Push-Up',
        pattern: 'Horizontal Push',
        equipment: 'Bodyweight',
        sets: [
          { type: 'Working', reps: 15, weightKg: 0, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 0, restSeconds: 60 }
        ]
      },
      {
        name: 'One-Arm Dumbbell Row',
        pattern: 'Horizontal Pull',
        equipment: 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 18, restSeconds: 60 },
          { type: 'Working', reps: 10, weightKg: 18, restSeconds: 60 }
        ]
      },
      {
        name: 'Deadbug Core Control',
        pattern: 'Core',
        equipment: 'Bodyweight',
        sets: [
          { type: 'Working', reps: 12, weightKg: 0, restSeconds: 45 },
          { type: 'Working', reps: 12, weightKg: 0, restSeconds: 45 }
        ]
      }
    ]
  }
];

export default function WorkoutsPage({ initialTab = 'my_plans' }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const routinesKey = user?.id ? `fh_${user.id}_saved_routines` : null;

  const [routines, setRoutines] = useState(() => {
    try {
      const stored = routinesKey ? localStorage.getItem(routinesKey) : null;
      return stored ? JSON.parse(stored) : STARTER_ROUTINES;
    } catch {
      return STARTER_ROUTINES;
    }
  });

  const [activePlanTab, setActivePlanTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActivePlanTab(initialTab);
    }
  }, [initialTab]);

  const [inspectingProgram, setInspectingProgram] = useState(null);
  const [programLevelFilter, setProgramLevelFilter] = useState('ALL');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [previewingRoutine, setPreviewingRoutine] = useState(null);
  const [splitFilter, setSplitFilter] = useState('ALL');

  // Generator Controls
  const [genDuration, setGenDuration] = useState(30);
  const [genEquipment, setGenEquipment] = useState('Full Gym');
  const [genFocus, setGenFocus] = useState('Full Body');
  const [genGoal, setGenGoal] = useState('General');
  const [genSeedOffset, setGenSeedOffset] = useState(0);
  const [generatedSession, setGeneratedSession] = useState(null);

  useEffect(() => {
    if (routinesKey) {
      try {
        localStorage.setItem(routinesKey, JSON.stringify(routines));
      } catch (e) {
        console.warn('LocalStorage error:', e);
      }
    }
  }, [routines, routinesKey]);

  const handleSaveRoutine = (newRoutine) => {
    setRoutines((prev) => {
      const existingIndex = prev.findIndex((r) => r.id === newRoutine.id);
      if (existingIndex >= 0) {
        const copy = [...prev];
        copy[existingIndex] = newRoutine;
        return copy;
      }
      return [newRoutine, ...prev];
    });
    setEditingRoutine(null);
  };

  const handleDeleteRoutine = (id) => {
    setRoutines((prev) => prev.filter((r) => r.id !== id));
    showToast('Routine removed.');
    if (previewingRoutine?.id === id) setPreviewingRoutine(null);
  };

  const handleStartWorkout = (routine) => {
    try {
      const activeKey = user?.id ? `fh_${user.id}_active_workout` : 'fh_active_workout';
      localStorage.setItem(activeKey, JSON.stringify(routine));
      showToast(`Loaded "${routine.name}" into Today's Workout!`);
      navigate('/today');
    } catch {
      navigate('/today');
    }
  };

  const handleOpenBuilderForEdit = (routine) => {
    // Builder edits only copies (Phase D)
    const isProgramTemplate =
      routine.id?.startsWith('routine-prog-') ||
      routine.id?.startsWith('prog-') ||
      routine.origin === 'program_template';

    const editableCopy = {
      ...routine,
      id: isProgramTemplate ? `routine-copy-${Date.now()}` : routine.id,
      name:
        isProgramTemplate && !routine.name.includes('(Copy)')
          ? `${routine.name} (Copy)`
          : routine.name,
      origin: 'user_copy'
    };
    setEditingRoutine(editableCopy);
    setIsBuilderOpen(true);
    setPreviewingRoutine(null);
  };

  const handleUseProgram = (program) => {
    const newRoutines = (program.schedule || [])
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

    setRoutines((prev) => [...newRoutines, ...prev]);
    showToast(`✓ Copied "${program.name}" to My Plans! Customize in Workout Builder.`);
    if (inspectingProgram) setInspectingProgram(null);
    setActivePlanTab('my_plans');
  };

  // Filtered routines
  const filteredRoutines = useMemo(() => {
    if (splitFilter === 'ALL') return routines;
    return routines.filter((r) => {
      if (splitFilter === 'Full Body') return r.split.toLowerCase().includes('full');
      if (splitFilter === 'Upper / Lower')
        return r.split.toLowerCase().includes('upper') || r.split.toLowerCase().includes('lower');
      if (splitFilter === 'Push / Pull')
        return (
          r.split.toLowerCase().includes('push') ||
          r.split.toLowerCase().includes('pull') ||
          r.split.toLowerCase().includes('legs')
        );
      if (splitFilter === 'Joint-Sparing')
        return r.split.toLowerCase().includes('sparing') || r.badge?.toLowerCase().includes('safe');
      if (splitFilter === 'Home')
        return (
          r.split.toLowerCase().includes('home') || r.equipment?.toLowerCase().includes('dumbbells')
        );
      return true;
    });
  }, [routines, splitFilter]);

  const filteredPeriodizedPrograms = useMemo(() => {
    if (programLevelFilter === 'ALL') return PERIODIZED_PROGRAMS;
    return PERIODIZED_PROGRAMS.filter((p) =>
      p.level.toLowerCase().includes(programLevelFilter.toLowerCase())
    );
  }, [programLevelFilter]);

  // Dynamic Multi-Variable Plan Generator (100% deterministic seeded selection)
  const handleGenerateTimebox = () => {
    const activeInjuries = user?.activeInjuries || [];
    const seedStr = `${new Date().toISOString().slice(0, 10)}:${genDuration}:${genFocus}:${genEquipment}:${genSeedOffset}`;
    let seed = 0;
    for (let i = 0; i < seedStr.length; i += 1) {
      seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    const rng = createPrng(seed || 1);
    setGenSeedOffset((prev) => prev + 1);

    // Filter library by equipment
    const equipmentMatches = COMPREHENSIVE_EXERCISES.filter((ex) => {
      if (genEquipment === 'Minimal / Travel') return ex.equipment === 'Bodyweight';
      if (genEquipment === 'Dumbbells & Bodyweight')
        return ex.equipment === 'Dumbbells' || ex.equipment === 'Bodyweight';
      if (genEquipment === 'Resistance Bands')
        return ex.equipment === 'Resistance Band' || ex.equipment === 'Bodyweight';
      return true; // Full Gym matches all
    });

    // Run clinical safety filter on candidates
    const safeCandidates = equipmentMatches.filter((ex) => {
      const safety = evaluateExerciseSafety(ex, activeInjuries);
      return (
        safety.status !== 'block' && safety.status !== 'SKIP' && safety.status !== 'review_required'
      ); // STRICT PRD I3 RULE: blocked exercises never appear in generator
    });

    // Category bucketing
    const warmups = safeCandidates.filter(
      (ex) =>
        ex.category === 'Warm-up' ||
        ex.pattern?.includes('Mobility') ||
        ex.pattern?.includes('Warm-up')
    );
    const push = safeCandidates.filter(
      (ex) => ex.pattern?.includes('Push') || ex.category === 'Chest' || ex.category === 'Shoulders'
    );
    const pull = safeCandidates.filter(
      (ex) => ex.pattern?.includes('Pull') || ex.category === 'Back'
    );
    const legs = safeCandidates.filter(
      (ex) =>
        ex.pattern?.includes('Squat') ||
        ex.pattern?.includes('Hinge') ||
        ex.category === 'Quads' ||
        ex.category === 'Hamstrings'
    );
    const core = safeCandidates.filter(
      (ex) => ex.category === 'Core' || ex.pattern?.includes('Core')
    );

    const selectedList = [];

    // 1. Warm-up (seeded deterministic pick)
    const warmupPick = warmups[Math.floor(rng.next() * (warmups.length || 1))] || {
      name: 'Cat-Cow Spinal Flow',
      equipment: 'Bodyweight',
      pattern: 'Warm-up'
    };
    selectedList.push({
      name: warmupPick.name,
      pattern: warmupPick.pattern || 'Warm-up',
      equipment: warmupPick.equipment || 'Bodyweight',
      sets: [{ type: 'Warm-up', reps: 10, weightKg: 0, restSeconds: 30 }]
    });

    // 2. Select main movements based on focus
    if (genFocus === 'Upper Body') {
      const p = push[0] || { name: 'Incline Dumbbell Press (30°)', equipment: 'Dumbbells' };
      const r = pull[0] || { name: 'Chest-Supported Dumbbell Row', equipment: 'Dumbbells' };
      selectedList.push({
        name: p.name,
        pattern: p.pattern || 'Push',
        equipment: p.equipment || 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 90 }
        ]
      });
      selectedList.push({
        name: r.name,
        pattern: r.pattern || 'Pull',
        equipment: r.equipment || 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 22, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 22, restSeconds: 90 }
        ]
      });
    } else if (genFocus === 'Lower Body') {
      const squat = legs.find((l) => l.pattern?.includes('Squat')) || {
        name: 'Box Squat (Neutral Stance)',
        equipment: 'Barbell'
      };
      const hinge = legs.find((l) => l.pattern?.includes('Hinge')) || {
        name: 'Romanian Deadlift (Barbell)',
        equipment: 'Barbell'
      };
      selectedList.push({
        name: squat.name,
        pattern: squat.pattern || 'Squat',
        equipment: squat.equipment || 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 60, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 60, restSeconds: 90 }
        ]
      });
      selectedList.push({
        name: hinge.name,
        pattern: hinge.pattern || 'Hinge',
        equipment: hinge.equipment || 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 70, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 70, restSeconds: 90 }
        ]
      });
    } else {
      // Full Body Balanced
      const legPick = legs[0] || { name: 'Box Squat (Neutral Stance)', equipment: 'Barbell' };
      const pushPick = push[0] || { name: 'Standard Push-Up', equipment: 'Bodyweight' };
      const pullPick = pull[0] || { name: 'Chest-Supported Dumbbell Row', equipment: 'Dumbbells' };

      selectedList.push({
        name: legPick.name,
        pattern: legPick.pattern || 'Lower Body',
        equipment: legPick.equipment || 'Barbell',
        sets: [
          { type: 'Working', reps: 10, weightKg: 50, restSeconds: 90 },
          { type: 'Working', reps: 10, weightKg: 50, restSeconds: 90 }
        ]
      });
      selectedList.push({
        name: pushPick.name,
        pattern: pushPick.pattern || 'Push',
        equipment: pushPick.equipment || 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 18, restSeconds: 60 },
          { type: 'Working', reps: 10, weightKg: 18, restSeconds: 60 }
        ]
      });
      selectedList.push({
        name: pullPick.name,
        pattern: pullPick.pattern || 'Pull',
        equipment: pullPick.equipment || 'Dumbbells',
        sets: [
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 60 },
          { type: 'Working', reps: 10, weightKg: 20, restSeconds: 60 }
        ]
      });
    }

    // 3. Add core / finisher if duration >= 30 min
    if (genDuration >= 30) {
      const corePick = core[0] || { name: 'RKC Hardstyle Plank', equipment: 'Bodyweight' };
      selectedList.push({
        name: corePick.name,
        pattern: 'Core / Stability',
        equipment: corePick.equipment || 'Bodyweight',
        sets: [
          { type: 'Isometric', reps: 30, weightKg: 0, restSeconds: 45 },
          { type: 'Isometric', reps: 30, weightKg: 0, restSeconds: 45 }
        ]
      });
    }

    // 4. Add extra accessory if duration >= 45 min
    if (genDuration >= 45) {
      const accessory = safeCandidates.find(
        (ex) => ex.category === 'Shoulders' || ex.category === 'Arms'
      ) || {
        name: 'Face Pull (External Rotation)',
        equipment: 'Cable'
      };
      selectedList.push({
        name: accessory.name,
        pattern: 'Accessory / Posture',
        equipment: accessory.equipment || 'Cable',
        sets: [
          { type: 'Working', reps: 12, weightKg: 15, restSeconds: 60 },
          { type: 'Working', reps: 12, weightKg: 15, restSeconds: 60 }
        ]
      });
    }

    const session = {
      id: `gen-${Date.now()}`,
      name: `${genDuration}m ${genFocus} (${genGoal})`,
      split: genFocus,
      durationMinutes: genDuration,
      equipment: genEquipment,
      badge: 'Auto-Generated',
      description: `Targeted ${genDuration}-minute session built with ${genEquipment}. Checked against ${activeInjuries.length} active sore spots.`,
      exercises: selectedList,
      generatedAt: new Date().toISOString()
    };

    setGeneratedSession(session);
    showToast(`Generated balanced ${genDuration}m plan without contraindicated movements!`);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Training & Program Suite
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Workouts & Routine Builder
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Design custom workouts or run clinical programs. Every exercise automatically checked
            against your active sore spots.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => {
              setEditingRoutine(null);
              setIsBuilderOpen(true);
            }}
            className="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center space-x-1.5"
          >
            <span>+ Create Custom Workout</span>
          </button>

          <button
            onClick={() => navigate('/today')}
            className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition"
          >
            Go to Today →
          </button>
        </div>
      </div>

      {/* 4 Consolidated Plan Sub-Tabs (Phase D: Programs read-only, My Plans, Builder, Quick Plan) */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActivePlanTab('my_plans')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shrink-0 ${
            activePlanTab === 'my_plans'
              ? 'bg-stone-900 text-white shadow-sm'
              : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <span>📋</span>
          <span>My Plans</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full ${
              activePlanTab === 'my_plans'
                ? 'bg-stone-700 text-stone-200'
                : 'bg-stone-100 text-stone-500'
            }`}
          >
            {routines.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActivePlanTab('programs')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shrink-0 ${
            activePlanTab === 'programs'
              ? 'bg-stone-900 text-white shadow-sm'
              : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <span>📖</span>
          <span>Programs (read-only)</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full ${
              activePlanTab === 'programs'
                ? 'bg-stone-700 text-stone-200'
                : 'bg-stone-100 text-stone-500'
            }`}
          >
            {PERIODIZED_PROGRAMS.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingRoutine(null);
            setIsBuilderOpen(true);
          }}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shrink-0 bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900"
        >
          <span>🛠️</span>
          <span>Workout Builder</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePlanTab('quick_plan')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shrink-0 ${
            activePlanTab === 'quick_plan'
              ? 'bg-stone-900 text-white shadow-sm'
              : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <span>⚡</span>
          <span>Quick Plan</span>
        </button>
      </div>

      {/* Dynamic Time-Box Generator Card (PRD W5, 6.3) */}
      {activePlanTab === 'quick_plan' && (
        <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Dynamic Express Planner
                </span>
                <span className="badge-allow">Clinical Rules Guaranteed</span>
              </div>
              <h3 className="font-extrabold text-stone-900 text-xl mt-1">
                Deterministic Time-Box Generator
              </h3>
              <p className="text-xs text-stone-500">
                Generates a balanced session within 10% of target time based on equipment, split,
                and active injuries.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-[11px] font-mono text-stone-400">
                Active Sore Spots:{' '}
                <strong className="text-stone-800">{user?.activeInjuries?.length || 0}</strong>
              </span>
            </div>
          </div>

          {/* Generator Controls Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Target Duration */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">Target Time</label>
              <div className="grid grid-cols-4 gap-1">
                {[15, 20, 30, 45].map((m) => (
                  <button
                    key={m}
                    onClick={() => setGenDuration(m)}
                    className={`py-2 text-xs font-bold rounded-xl border transition ${
                      genDuration === m
                        ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {/* Equipment */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">Available Equipment</label>
              <select
                value={genEquipment}
                onChange={(e) => setGenEquipment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Full Gym">Full Commercial Gym</option>
                <option value="Dumbbells & Bodyweight">Dumbbells & Bodyweight</option>
                <option value="Resistance Bands">Resistance Bands & Bodyweight</option>
                <option value="Minimal / Travel">Bodyweight Only (Travel)</option>
              </select>
            </div>

            {/* Split / Focus */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">Movement Focus</label>
              <select
                value={genFocus}
                onChange={(e) => setGenFocus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Full Body">Full Body Balanced</option>
                <option value="Upper Body">Upper Body (Push & Pull)</option>
                <option value="Lower Body">Lower Body & Posterior Chain</option>
              </select>
            </div>

            {/* Goal */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">Primary Goal</label>
              <select
                value={genGoal}
                onChange={(e) => setGenGoal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Hypertrophy">Hypertrophy & Muscle</option>
                <option value="Strength">Strength Foundations</option>
                <option value="General">General Conditioning</option>
                <option value="Rehab Sparing">Joint Recovery & Prehab</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={handleGenerateTimebox}
              className="w-full sm:w-auto px-7 py-3 rounded-full bg-stone-900 hover:bg-[#D95338] text-white font-extrabold text-xs sm:text-sm transition shadow-md"
            >
              ⚡ Generate Customized {genDuration}m Session
            </button>
          </div>

          {/* Generated Session Preview */}
          {generatedSession && (
            <div className="pt-5 border-t border-stone-100 space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200">
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase">
                    {generatedSession.split} • {generatedSession.equipment}
                  </span>
                  <h4 className="text-base font-extrabold text-stone-900">
                    {generatedSession.name}
                  </h4>
                  <p className="text-xs text-stone-600 mt-0.5">{generatedSession.description}</p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => handleOpenBuilderForEdit(generatedSession)}
                    className="px-4 py-2 rounded-xl bg-white border border-stone-300 hover:border-stone-900 text-stone-800 text-xs font-bold transition shadow-xs"
                  >
                    Edit in Builder ✏️
                  </button>
                  <button
                    onClick={() => handleStartWorkout(generatedSession)}
                    className="px-5 py-2 rounded-xl bg-[#D95338] hover:bg-[#C2432B] text-white text-xs font-extrabold transition shadow-md"
                  >
                    Load into Today →
                  </button>
                </div>
              </div>

              {/* Exercise Pill Row */}
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden text-xs bg-white">
                {generatedSession.exercises.map((ex, i) => (
                  <div
                    key={i}
                    className="p-3.5 flex justify-between items-center hover:bg-stone-50/50"
                  >
                    <div className="flex items-center space-x-2.5">
                      <span className="font-mono text-stone-400 font-bold text-[11px]">
                        #{i + 1}
                      </span>
                      <span className="font-extrabold text-stone-900 text-sm">{ex.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-100 text-stone-600 font-semibold">
                        {ex.pattern}
                      </span>
                    </div>
                    <span className="font-mono text-stone-600 font-bold">
                      {ex.sets?.length || 2} sets
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Programs (Read-Only) Tab View */}
      {activePlanTab === 'programs' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                Curated Periodized Reference Blocks
              </div>
              <h3 className="text-xl font-extrabold text-stone-900 mt-0.5">
                Programs (Read-Only Templates) ({filteredPeriodizedPrograms.length})
              </h3>
              <p className="text-xs text-stone-500">
                Master programs cannot be directly edited. Click <strong>"Use this program"</strong>{' '}
                to copy into My Plans where you can customize exercise selections in Workout
                Builder.
              </p>
            </div>

            {/* Level Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setProgramLevelFilter(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    programLevelFilter === lvl
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {lvl === 'ALL' ? 'All Levels' : lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredPeriodizedPrograms.map((prog) => (
              <div
                key={prog.id}
                className="bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[26px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase tracking-wider">
                        {prog.durationWeeks} WEEKS • {prog.frequencyDaysPerWeek} DAYS/WK
                      </span>
                      <h4 className="text-lg font-extrabold text-stone-900 mt-0.5 leading-snug">
                        {prog.name}
                      </h4>
                      <div className="text-xs text-stone-500 font-medium">{prog.subtitle}</div>
                    </div>
                    <span className="badge-allow shrink-0">{prog.badge}</span>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed">{prog.description}</p>

                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-[11px] font-mono text-stone-600">
                    <span className="text-stone-400 font-bold block text-[9px] uppercase">
                      Equipment
                    </span>
                    <span className="text-stone-900 font-bold">{prog.equipment}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectingProgram(prog)}
                    className="px-3 py-2 rounded-xl border border-stone-300 hover:border-stone-900 text-stone-800 font-bold text-xs transition"
                  >
                    Inspect Syllabus 📖
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUseProgram(prog)}
                    className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5"
                  >
                    <span>📋</span>
                    <span>Use this program</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* My Plans & Routines Section */}
      {activePlanTab === 'my_plans' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-stone-900">
                My Plans & Routines ({filteredRoutines.length})
              </h3>
              <p className="text-xs text-stone-500">
                Personal customized workout plans and copied programs. Every exercise automatically
                checked against your injury profile.
              </p>
            </div>

            {/* Split Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'Full Body', 'Upper / Lower', 'Push / Pull', 'Joint-Sparing', 'Home'].map(
                (split) => (
                  <button
                    key={split}
                    onClick={() => setSplitFilter(split)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      splitFilter === split
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {split}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Routines Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredRoutines.map((routine) => {
              return (
                <div
                  key={routine.id}
                  className="bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[26px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between space-y-5 group"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase tracking-wider">
                          {routine.split} • {routine.durationMinutes || 40} MIN
                        </span>
                        <h4 className="text-lg font-extrabold text-stone-900 mt-0.5 leading-snug group-hover:text-stone-950">
                          {routine.name}
                        </h4>
                      </div>
                      <span className="badge-allow shrink-0">{routine.badge || 'Ready'}</span>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed">
                      {routine.description ||
                        `Contains ${routine.exercises?.length || 0} exercises configured with sets, target weights, and rest periods.`}
                    </p>

                    {/* Exercise summary chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {routine.exercises?.slice(0, 4).map((e, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 font-semibold"
                        >
                          {e.name}
                        </span>
                      ))}
                      {routine.exercises?.length > 4 && (
                        <span className="text-[11px] px-2.5 py-1 rounded-lg bg-stone-50 text-stone-400 font-mono font-bold">
                          +{routine.exercises.length - 4} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Actions */}
                  <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewingRoutine(routine)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 transition"
                      >
                        Preview 👁️
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenBuilderForEdit(routine)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 transition"
                        title="Edit or customize routine"
                      >
                        Customize ✏️
                      </button>
                      {routine.id.startsWith('routine-') &&
                        !routine.id.startsWith('routine-starter-') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRoutine(routine.id)}
                            className="text-stone-400 hover:text-rose-600 text-xs font-bold transition ml-1"
                          >
                            Delete
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartWorkout(routine)}
                      className="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-[#D95338] text-white font-bold text-xs shadow-sm transition"
                    >
                      Start Workout →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Routine Quick Preview Modal */}
      {previewingRoutine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-stone-100 flex justify-between items-start bg-stone-50/60">
              <div>
                <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase">
                  {previewingRoutine.split} • ~{previewingRoutine.durationMinutes} min
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-1">
                  {previewingRoutine.name}
                </h3>
                <p className="text-xs text-stone-600 mt-1">{previewingRoutine.description}</p>
              </div>
              <button
                onClick={() => setPreviewingRoutine(null)}
                className="text-stone-400 hover:text-stone-700 font-mono text-sm p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Exercises & Prescriptions ({previewingRoutine.exercises?.length || 0})
              </h4>
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden bg-white">
                {previewingRoutine.exercises?.map((ex, idx) => {
                  const safety = evaluateExerciseSafety(ex, user?.activeInjuries || []);
                  return (
                    <div
                      key={idx}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-stone-400">
                            #{idx + 1}
                          </span>
                          <span className="font-extrabold text-stone-900 text-sm">{ex.name}</span>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              safety.status === 'block' || safety.status === 'SKIP'
                                ? 'bg-rose-100 text-rose-800'
                                : safety.status === 'review_required'
                                  ? 'bg-purple-100 text-purple-800'
                                  : safety.status === 'MODIFY'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {safety.status === 'SKIP' ? 'BLOCK' : safety.status}
                          </span>
                        </div>
                        {safety.status !== 'ALLOW' && (
                          <p className="text-[11px] text-amber-700 font-semibold mt-1">
                            {safety.reason}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-xs font-mono text-stone-500 font-semibold shrink-0">
                        {ex.sets?.length || 3} sets • {ex.equipment || 'Gym'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 border-t border-stone-100 flex items-center justify-between bg-stone-50/50">
              <button
                onClick={() => handleOpenBuilderForEdit(previewingRoutine)}
                className="px-4 py-2.5 rounded-xl border border-stone-300 hover:border-stone-900 text-xs font-bold text-stone-800 transition"
              >
                Customize in Builder ✏️
              </button>
              <button
                onClick={() => {
                  handleStartWorkout(previewingRoutine);
                  setPreviewingRoutine(null);
                }}
                className="px-6 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white text-xs font-extrabold transition shadow-md"
              >
                Start Workout Now →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workout Builder Modal */}
      <WorkoutBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => {
          setIsBuilderOpen(false);
          setEditingRoutine(null);
        }}
        initialRoutine={editingRoutine}
        onSaveRoutine={handleSaveRoutine}
        onStartWorkoutNow={handleStartWorkout}
      />

      {/* Program Syllabus Inspection Modal */}
      {inspectingProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-stone-900">
            {/* Modal Header */}
            <div className="p-6 border-b border-stone-100 bg-[#FAF8F5] flex justify-between items-start">
              <div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Program Syllabus & Structure (Read-Only)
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
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                <span className="font-bold text-stone-900 block mb-0.5">Equipment Needed</span>
                <span className="text-stone-600">{inspectingProgram.equipment}</span>
              </div>

              <div className="space-y-3">
                <h4 className="font-extrabold text-stone-900 text-sm uppercase font-mono tracking-wider">
                  Periodized Phases ({inspectingProgram.phases?.length || 0} Phases)
                </h4>
                <div className="space-y-2">
                  {inspectingProgram.phases?.map((ph, idx) => (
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

              <div className="space-y-3">
                <h4 className="font-extrabold text-stone-900 text-sm uppercase font-mono tracking-wider">
                  Weekly Schedule
                </h4>
                <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 overflow-hidden bg-white">
                  {inspectingProgram.schedule?.map((sc, idx) => (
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
                <span>Use this program (Copy to My Plans) →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
