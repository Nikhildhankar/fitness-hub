import React, { useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';

export default function CustomExerciseModal({ isOpen, onClose, onExerciseCreated }) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Chest');
  const [pattern, setPattern] = useState('Horizontal Push');
  const [equipment, setEquipment] = useState('Dumbbells');
  const [primaryMuscle, setPrimaryMuscle] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const newEx = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      category,
      pattern,
      equipment,
      muscles: primaryMuscle ? [primaryMuscle.trim()] : ['General Conditioning'],
      bodyRegions: [],
      cues: {
        setup: 'User customized exercise.',
        execution: notes.trim() || 'Execute with steady tempo and controlled breathing.',
        mistake: 'Avoid rushing or using excess momentum.'
      },
      isCustom: true
    };

    try {
      await fetch('/api/v1/custom-exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: newEx.name,
          equipment: [newEx.equipment],
          muscles: newEx.muscles,
          movementPattern: newEx.pattern,
          notes: newEx.cues.execution
        })
      });
    } catch {
      // Handled locally
    }

    onExerciseCreated(newEx);
    showToast(`Custom exercise "${newEx.name}" added to your library!`);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white border border-stone-200 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Custom Movement
            </span>
            <h3 className="font-extrabold text-stone-900 text-lg">Add Custom Exercise</h3>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 text-sm font-mono"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">Exercise Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ring Archer Push-Up"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Chest">Chest</option>
                <option value="Back">Back</option>
                <option value="Legs">Legs</option>
                <option value="Shoulders">Shoulders</option>
                <option value="Arms">Arms</option>
                <option value="Core">Core</option>
                <option value="Mobility & Rehab">Mobility & Rehab</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700">Equipment</label>
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                <option value="Barbell">Barbell</option>
                <option value="Dumbbells">Dumbbells</option>
                <option value="Cable">Cable</option>
                <option value="Machine">Machine</option>
                <option value="Bodyweight">Bodyweight</option>
                <option value="Resistance Bands">Resistance Bands</option>
                <option value="Kettlebell">Kettlebell</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">Primary Muscle Group</label>
            <input
              type="text"
              value={primaryMuscle}
              onChange={(e) => setPrimaryMuscle(e.target.value)}
              placeholder="e.g. Lats, Upper Chest, Glutes"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">Execution Notes / Form Cues</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Keep ribcage down, 3s eccentric descent..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none resize-none"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-5 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs shadow-sm hover:bg-stone-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Custom Exercise'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
