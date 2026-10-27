import React, { useState } from 'react';

/**
 * Interactive photo comparison modal.
 * Supports side-by-side, split slider, and pose alignment overlay modes (PRD P4, PROG-03).
 *
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {Object} props.compareData - { a: { weekStart, photos: [] }, b: { weekStart, photos: [] }, notes: { a, b } }
 * @param {Function} props.getPhotoUrl - (photoId) => Promise<string>
 * @param {Function} props.onClose - () => void
 */
export function PhotoCompareModal({
  isOpen,
  compareData,
  getPhotoUrl,
  onClose
}) {
  const [selectedAngle, setSelectedAngle] = useState('front');
  const [mode, setMode] = useState('side_by_side'); // 'side_by_side' | 'slider' | 'overlay'
  const [sliderPos, setSliderPos] = useState(50); // percentage 0-100
  const [overlayOpacity, setOverlayOpacity] = useState(0.5); // 0.0 to 1.0
  const [urls, setUrls] = useState({}); // { photoId: signedUrl }

  if (!isOpen || !compareData) return null;

  const { a, b, notes } = compareData;

  const photoA = a?.photos?.find(p => p.angle === selectedAngle);
  const photoB = b?.photos?.find(p => p.angle === selectedAngle);

  // Load signed URLs for viewing if not cached
  React.useEffect(() => {
    async function loadUrls() {
      if (photoA && !urls[photoA.id] && getPhotoUrl) {
        try {
          const url = await getPhotoUrl(photoA.id);
          setUrls(prev => ({ ...prev, [photoA.id]: url }));
        } catch (e) {
          console.error(e);
        }
      }
      if (photoB && !urls[photoB.id] && getPhotoUrl) {
        try {
          const url = await getPhotoUrl(photoB.id);
          setUrls(prev => ({ ...prev, [photoB.id]: url }));
        } catch (e) {
          console.error(e);
        }
      }
    }
    loadUrls();
  }, [photoA, photoB, getPhotoUrl, urls]);

  const urlA = photoA ? urls[photoA.id] || null : null;
  const urlB = photoB ? urls[photoB.id] || null : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex flex-wrap justify-between items-center gap-3">
          <div>
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
              Visual Progression
            </span>
            <h2 id="compare-title" className="text-lg font-bold text-white">
              Week {a?.weekStart} vs Week {b?.weekStart}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Switcher */}
            <div className="flex bg-slate-800 rounded-xl p-1 border border-slate-700 text-xs">
              {[
                { id: 'side_by_side', label: 'Side by Side' },
                { id: 'slider', label: 'Split Slider' },
                { id: 'overlay', label: 'Pose Overlay' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition ${
                    mode === m.id
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 ml-2"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Angle Filter Buttons */}
        <div className="px-6 py-2.5 bg-slate-950/60 border-b border-slate-800 flex justify-between items-center">
          <div className="flex gap-2">
            {['front', 'side', 'back'].map(angle => (
              <button
                key={angle}
                type="button"
                onClick={() => setSelectedAngle(angle)}
                className={`text-xs px-3.5 py-1.5 rounded-lg font-bold uppercase transition ${
                  selectedAngle === angle
                    ? 'bg-slate-800 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {angle} View
              </button>
            ))}
          </div>

          {mode === 'overlay' && (
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Ghost Opacity:</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                className="w-24 accent-emerald-500 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Comparison Display Body */}
        <div className="p-6 flex-1 overflow-y-auto flex flex-col items-center justify-center min-h-[360px]">
          {/* 1. Side-by-Side Mode */}
          {mode === 'side_by_side' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full h-full max-w-3xl">
              {/* Week A */}
              <div className="flex flex-col items-center bg-slate-950 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs font-bold text-slate-300 mb-2">Week {a?.weekStart} (Before)</span>
                <div className="relative w-full h-80 bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center border border-slate-800">
                  {urlA ? (
                    <img src={urlA} alt={`Week ${a?.weekStart} ${selectedAngle}`} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-500">No {selectedAngle} photo recorded</span>
                  )}
                </div>
                {notes?.a && (
                  <p className="text-[11px] text-slate-400 mt-2 italic text-center">"{notes.a}"</p>
                )}
              </div>

              {/* Week B */}
              <div className="flex flex-col items-center bg-slate-950 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs font-bold text-emerald-400 mb-2">Week {b?.weekStart} (After)</span>
                <div className="relative w-full h-80 bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center border border-slate-800">
                  {urlB ? (
                    <img src={urlB} alt={`Week ${b?.weekStart} ${selectedAngle}`} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-500">No {selectedAngle} photo recorded</span>
                  )}
                </div>
                {notes?.b && (
                  <p className="text-[11px] text-slate-400 mt-2 italic text-center">"{notes.b}"</p>
                )}
              </div>
            </div>
          )}

          {/* 2. Split Slider Mode */}
          {mode === 'slider' && (
            <div className="flex flex-col items-center w-full max-w-xl">
              <div className="relative w-full h-96 bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 select-none">
                {urlA && (
                  <img src={urlA} alt="Before" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                )}
                {urlB && (
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
                  >
                    <img src={urlB} alt="After" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                  </div>
                )}

                {/* Divider Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] cursor-ew-resize pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white shadow flex items-center justify-center text-[10px] text-black font-bold">
                    ⬌
                  </div>
                </div>
              </div>

              <div className="w-full mt-4 flex items-center gap-4 text-xs text-slate-400">
                <span>Week {a?.weekStart}</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderPos}
                  onChange={(e) => setSliderPos(parseInt(e.target.value, 10))}
                  className="flex-1 accent-emerald-500 cursor-ew-resize"
                />
                <span>Week {b?.weekStart}</span>
              </div>
            </div>
          )}

          {/* 3. Pose Alignment Overlay Mode */}
          {mode === 'overlay' && (
            <div className="flex flex-col items-center w-full max-w-xl">
              <div className="relative w-full h-96 bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
                {urlA && (
                  <img src={urlA} alt="Base" className="absolute max-h-full max-w-full object-contain" />
                )}
                {urlB && (
                  <img
                    src={urlB}
                    alt="Overlay"
                    className="absolute max-h-full max-w-full object-contain pointer-events-none"
                    style={{ opacity: overlayOpacity }}
                  />
                )}
              </div>
              <p className="text-xs text-slate-400 mt-3 text-center">
                Adjust slider above to blend Week {b?.weekStart} over Week {a?.weekStart} to check silhouette changes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default PhotoCompareModal;
