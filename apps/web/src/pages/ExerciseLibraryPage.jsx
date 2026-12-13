import React, { useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { COMPREHENSIVE_EXERCISES, evaluateExerciseSafety } from '../data/exerciseLibraryData.js';
import ExerciseDetailModal from '../components/exercise/ExerciseDetailModal.jsx';
import CustomExerciseModal from '../components/exercise/CustomExerciseModal.jsx';
import BodyMap from '../components/BodyMap.jsx';

const CATEGORIES = [
  'ALL',
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Mobility & Rehab'
];
const SAFETY_FILTERS = [
  { id: 'ALL', label: 'All Safety Levels' },
  { id: 'allow', label: 'Safe / Allowed (Green)' },
  { id: 'modify', label: 'Needs Modification (Amber)' },
  { id: 'warn', label: 'Caution / Submaximal (Orange)' },
  { id: 'block', label: 'Skipped / Blocked (Red)' },
  { id: 'review_required', label: 'Physio Review Required (Purple)' }
];

export default function ExerciseLibraryPage() {
  const { user } = useAuth();
  const [exercises, setExercises] = useState(COMPREHENSIVE_EXERCISES);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSafety, setSelectedSafety] = useState('ALL');
  const [selectedEquipment, setSelectedEquipment] = useState('ALL');
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [showBodyMap, setShowBodyMap] = useState(false);

  // Modals state
  const [activeExerciseModal, setActiveExerciseModal] = useState(null);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);

  // Filtered Exercises
  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      // 1. Category
      if (selectedCategory !== 'ALL' && ex.category !== selectedCategory) {
        return false;
      }

      // 2. Equipment
      if (selectedEquipment !== 'ALL' && ex.equipment !== selectedEquipment) {
        return false;
      }

      // 2b. Body Map Region
      if (selectedRegion) {
        const regions = [
          ...(ex.bodyRegions || []),
          ...(ex.regions || []),
          ...(ex.muscles || [])
        ].map((r) => String(r).toLowerCase());
        const normalized = selectedRegion.toLowerCase();
        const regionMatch = regions.some(
          (r) =>
            r.includes(normalized) ||
            (normalized === 'lower_back' && (r.includes('back') || r.includes('lumbar'))) ||
            (normalized === 'hip' && (r.includes('glute') || r.includes('hip'))) ||
            (normalized === 'knee' &&
              (r.includes('quad') || r.includes('hamstring') || r.includes('knee')))
        );
        if (!regionMatch) return false;
      }

      // 3. Safety Evaluation
      const safety = evaluateExerciseSafety(ex, user?.activeInjuries);
      if (selectedSafety !== 'ALL') {
        const filterVal = selectedSafety.toLowerCase();
        const stat = (safety.status || '').toLowerCase();
        const badge = (safety.badge || '').toLowerCase();
        if (stat !== filterVal && badge !== filterVal) {
          return false;
        }
      }

      // 4. Search text
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesName = ex.name.toLowerCase().includes(query);
        const matchesPattern = ex.pattern?.toLowerCase().includes(query);
        const matchesMuscles = ex.muscles?.some((m) => m.toLowerCase().includes(query));
        const matchesEquip = ex.equipment?.toLowerCase().includes(query);
        return matchesName || matchesPattern || matchesMuscles || matchesEquip;
      }

      return true;
    });
  }, [
    exercises,
    searchTerm,
    selectedCategory,
    selectedSafety,
    selectedEquipment,
    selectedRegion,
    user?.activeInjuries
  ]);

  const handleCustomCreated = (newEx) => {
    setExercises((prev) => [newEx, ...prev]);
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Clinical Catalog ({exercises.length} Movements)
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Exercise Technique & Safety Library
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Every movement evaluated against your active injuries. Shows exact joint-friendly cues
            and alternatives.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowBodyMap((v) => !v)}
            aria-expanded={showBodyMap}
            className="px-4 py-2.5 rounded-full bg-white border border-stone-300 hover:border-stone-900 text-stone-800 font-bold text-xs sm:text-sm transition"
          >
            {showBodyMap ? 'Hide Body Map' : 'Body Map Filter'}
          </button>
          <button
            onClick={() => setIsCustomModalOpen(true)}
            className="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-md transition"
          >
            + Add Custom Movement
          </button>
        </div>
      </div>

      {showBodyMap && (
        <BodyMap selectedRegion={selectedRegion} onSelectRegion={setSelectedRegion} />
      )}

      {/* Search and Filters Bar */}
      <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 shadow-md space-y-4">
        {/* Search input */}
        <div className="relative">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search exercises by name, muscle (e.g. Quads, Lats, Chest), or equipment..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-stone-300 bg-stone-50/60 text-stone-900 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white transition"
          />
          <span className="absolute left-4 top-3.5 text-stone-400 text-sm">🔍</span>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-4 top-3.5 text-stone-400 hover:text-stone-700 text-xs font-mono font-bold"
            >
              Clear
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full font-bold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Safety and Equipment Sub-filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-stone-600">Injury Status:</span>
            <select
              value={selectedSafety}
              onChange={(e) => setSelectedSafety(e.target.value)}
              className="px-3.5 py-1.5 rounded-xl border border-stone-300 bg-white font-bold text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-900"
            >
              {SAFETY_FILTERS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-stone-600">Equipment:</span>
            <select
              value={selectedEquipment}
              onChange={(e) => setSelectedEquipment(e.target.value)}
              className="px-3.5 py-1.5 rounded-xl border border-stone-300 bg-white font-bold text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-900"
            >
              <option value="ALL">All Equipment</option>
              <option value="Barbell">Barbell</option>
              <option value="Dumbbells">Dumbbells</option>
              <option value="Cable">Cable Machine</option>
              <option value="Machine">Machine</option>
              <option value="Bodyweight">Bodyweight</option>
              <option value="Pull-Up Bar">Pull-Up Bar</option>
              <option value="Resistance Bands">Resistance Bands</option>
            </select>
          </div>

          <div className="text-stone-500 font-mono font-bold text-[11px]">
            Showing {filteredExercises.length} of {exercises.length} movements
          </div>
        </div>
      </div>

      {/* Exercise Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredExercises.map((ex) => {
          const safety = evaluateExerciseSafety(ex, user?.activeInjuries);
          return (
            <div
              key={ex.id}
              onClick={() => setActiveExerciseModal(ex)}
              className="bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[24px] p-5 shadow-sm hover:shadow-xl transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold tracking-wider text-[#D95338] uppercase">
                    {ex.category} • {ex.pattern}
                  </span>
                  <span
                    className={`fh-still text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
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
                </div>

                <h3 className="font-extrabold text-base text-stone-900 group-hover:text-[#D95338] transition leading-snug">
                  {ex.name}
                </h3>

                <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                  {(safety.status || '').toLowerCase() !== 'allow'
                    ? safety.reason
                    : ex.cues?.execution ||
                      'Click for complete form cues, setup points, and alternatives.'}
                </p>
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-600">
                <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800">
                  {ex.equipment}
                </span>
                <span className="text-stone-400 font-extrabold group-hover:text-stone-900 transition">
                  View cues →
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {filteredExercises.length === 0 && (
        <div className="p-12 text-center bg-white rounded-3xl border border-stone-200 space-y-3">
          <div className="text-3xl">🔍</div>
          <h4 className="font-extrabold text-stone-900 text-base">
            No exercises match your filters
          </h4>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Try resetting your search query or selecting "All Safety" / "All Equipment".
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedCategory('ALL');
              setSelectedSafety('ALL');
              setSelectedEquipment('ALL');
            }}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 transition"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Exercise Detail View Modal */}
      {activeExerciseModal && (
        <ExerciseDetailModal
          exercise={activeExerciseModal}
          safety={evaluateExerciseSafety(activeExerciseModal, user?.activeInjuries)}
          onClose={() => setActiveExerciseModal(null)}
        />
      )}

      {/* Custom Exercise Creation Modal */}
      <CustomExerciseModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onExerciseCreated={handleCustomCreated}
      />
    </div>
  );
}
