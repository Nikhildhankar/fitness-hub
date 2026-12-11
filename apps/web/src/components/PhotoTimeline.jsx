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
      setSelectedWeeks(selectedWeeks.filter((w) => w !== week));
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
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl space-y-6 text-stone-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase tracking-widest">
            Private Gallery
          </span>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">
            Progress Photo Timeline
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
            Encrypted private storage. Select any 2 weeks to compare alignment and posture.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {selectedWeeks.length === 2 && (
            <button
              type="button"
              onClick={handleLaunchCompare}
              className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] shadow-md shadow-[#D95338]/20 transition flex items-center gap-1.5"
            >
              🔍 Compare ({selectedWeeks[0]} vs {selectedWeeks[1]})
            </button>
          )}

          {onAddPhoto && (
            <button
              type="button"
              onClick={() => onAddPhoto(new Date().toISOString().slice(0, 10))}
              className="px-5 py-2.5 rounded-full text-xs font-bold text-stone-800 bg-stone-100 hover:bg-stone-200 border border-stone-300 transition"
            >
              + Add Photos
            </button>
          )}
        </div>
      </div>

      {/* Timeline List */}
      {sortedWeeks.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-stone-200 rounded-2xl bg-[#FAF8F5]">
          <p className="text-sm text-stone-700 font-bold">No progress photos recorded yet.</p>
          <p className="text-xs text-stone-500 mt-1">
            Take front, side, and back photos to track your journey privately.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedWeeks.map((week) => {
            const weekPhotos = weeksMap.get(week) || [];
            const isSelected = selectedWeeks.includes(week);

            return (
              <div
                key={week}
                className={`border-2 rounded-2xl p-5 transition ${
                  isSelected
                    ? 'bg-stone-50 border-stone-900 shadow-md'
                    : 'bg-[#FAF8F5] border-stone-200 hover:border-stone-300'
                }`}
              >
                {/* Week Header */}
                <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleWeekSelection(week)}
                      className={`text-xs px-3 py-1.5 rounded-full border font-bold transition ${
                        isSelected
                          ? 'bg-stone-900 border-stone-900 text-white'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {isSelected ? '✓ Selected for Compare' : 'Select to Compare'}
                    </button>
                    <span className="text-sm font-extrabold text-stone-900">Week of {week}</span>
                  </div>

                  {onDeleteWeek && (
                    <button
                      type="button"
                      onClick={() => onDeleteWeek(week)}
                      className="text-xs font-bold text-stone-400 hover:text-rose-600 transition"
                      title="Delete all photos for this week"
                    >
                      Delete Week
                    </button>
                  )}
                </div>

                {/* Photo Angles Grid */}
                <div className="grid grid-cols-3 gap-3">
                  {['front', 'side', 'back'].map((angle) => {
                    const photo = weekPhotos.find((p) => p.angle === angle);

                    return (
                      <div
                        key={angle}
                        className="bg-white border border-stone-200 rounded-xl p-3 flex flex-col items-center justify-center min-h-[140px] relative group"
                      >
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                          {angle}
                        </span>

                        {photo ? (
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="w-16 h-20 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-center text-emerald-800 text-xs font-bold">
                              📷 Ready
                            </div>
                            {onDeletePhoto && (
                              <button
                                type="button"
                                onClick={() => onDeletePhoto(photo.id)}
                                className="text-[10px] font-bold text-stone-400 hover:text-rose-600"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400 italic">Empty</span>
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
