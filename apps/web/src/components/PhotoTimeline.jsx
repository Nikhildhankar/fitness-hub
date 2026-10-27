import React, { useState } from 'react';

/**
 * Chronological Photo Timeline Gallery.
 * (PRD P4, PROG-03)
 *
 * @param {Object} props
 * @param {Array<Object>} props.photos - [{ id, weekStart, angle, createdAt }]
 * @param {Function} props.onSelectCompare - (weekA, weekB) => void
 * @param {Function} props.onAddPhoto - (weekStart) => void
 * @param {Function} props.onDeletePhoto - (photoId) => Promise<void>
 * @param {Function} props.onDeleteWeek - (weekStart) => Promise<void>
 */
export function PhotoTimeline({
  photos = [],
  onSelectCompare,
  onAddPhoto,
  onDeletePhoto,
  onDeleteWeek
}) {
  const [selectedWeeks, setSelectedWeeks] = useState([]); // [weekA, weekB]

  // Group photos by weekStart descending
  const weeksMap = new Map();
  for (const p of photos) {
    if (!weeksMap.has(p.weekStart)) {
      weeksMap.set(p.weekStart, []);
    }
    weeksMap.get(p.weekStart).push(p);
  }

  const sortedWeeks = Array.from(weeksMap.keys()).sort((a, b) => new Date(b) - new Date(a));

  const toggleWeekSelection = (week) => {
    if (selectedWeeks.includes(week)) {
      setSelectedWeeks(selectedWeeks.filter(w => w !== week));
    } else {
      if (selectedWeeks.length >= 2) {
        setSelectedWeeks([selectedWeeks[1], week]);
      } else {
        setSelectedWeeks([...selectedWeeks, week]);
      }
    }
  };

  const handleLaunchCompare = () => {
    if (selectedWeeks.length === 2 && onSelectCompare) {
      // sort chronologically
      const [w1, w2] = [...selectedWeeks].sort((a, b) => new Date(a) - new Date(b));
      onSelectCompare(w1, w2);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
            Private Gallery
          </span>
          <h2 className="text-xl font-bold text-white">Progress Photo Timeline</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Encrypted private storage. Select any 2 weeks to compare alignment and posture.
          </p>
        </div>

        <div className="flex gap-2.5">
          {selectedWeeks.length === 2 && (
            <button
              type="button"
              onClick={handleLaunchCompare}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/40 transition flex items-center gap-1.5"
            >
              🔍 Compare ({selectedWeeks[0]} vs {selectedWeeks[1]})
            </button>
          )}

          {onAddPhoto && (
            <button
              type="button"
              onClick={() => onAddPhoto(new Date().toISOString().slice(0, 10))}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
            >
              + Add Photos
            </button>
          )}
        </div>
      </div>

      {/* Timeline List */}
      {sortedWeeks.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-slate-800 rounded-2xl">
          <p className="text-sm text-slate-400 font-medium">No progress photos recorded yet.</p>
          <p className="text-xs text-slate-500 mt-1">Take front, side, and back photos to track your journey privately.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedWeeks.map(week => {
            const weekPhotos = weeksMap.get(week) || [];
            const isSelected = selectedWeeks.includes(week);

            return (
              <div
                key={week}
                className={`border rounded-2xl p-4 transition ${
                  isSelected
                    ? 'bg-slate-800/80 border-emerald-500/50 shadow-lg shadow-emerald-950/40'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Week Header */}
                <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleWeekSelection(week)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-semibold transition ${
                        isSelected
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      {isSelected ? '✓ Selected for Compare' : 'Select to Compare'}
                    </button>
                    <span className="text-sm font-bold text-white">Week of {week}</span>
                  </div>

                  {onDeleteWeek && (
                    <button
                      type="button"
                      onClick={() => onDeleteWeek(week)}
                      className="text-[11px] text-slate-500 hover:text-rose-400 transition"
                      title="Delete all photos for this week"
                    >
                      Delete Week
                    </button>
                  )}
                </div>

                {/* Photo Angles Grid */}
                <div className="grid grid-cols-3 gap-3">
                  {['front', 'side', 'back'].map(angle => {
                    const photo = weekPhotos.find(p => p.angle === angle);

                    return (
                      <div
                        key={angle}
                        className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col items-center justify-center min-h-[140px] relative group"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          {angle}
                        </span>

                        {photo ? (
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="w-16 h-20 bg-emerald-950/30 border border-emerald-500/30 rounded-lg flex items-center justify-center text-emerald-400 text-xs font-semibold">
                              📷 Ready
                            </div>
                            {onDeletePhoto && (
                              <button
                                type="button"
                                onClick={() => onDeletePhoto(photo.id)}
                                className="text-[10px] text-slate-500 hover:text-rose-400"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-600 italic">Empty</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
export default PhotoTimeline;
