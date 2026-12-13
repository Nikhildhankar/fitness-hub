import React, { useState } from 'react';

const BODY_REGIONS = [
  { id: 'shoulder', label: 'Shoulder', view: 'both', cx: 68, cy: 68, r: 12, mirrorCx: 132 },
  { id: 'elbow', label: 'Elbow', view: 'both', cx: 56, cy: 108, r: 10, mirrorCx: 144 },
  { id: 'wrist', label: 'Wrist & Hand', view: 'both', cx: 48, cy: 145, r: 9, mirrorCx: 152 },
  { id: 'lower_back', label: 'Lower Back', view: 'back', cx: 100, cy: 118, r: 14 },
  { id: 'hip', label: 'Hip & Pelvis', view: 'both', cx: 82, cy: 142, r: 12, mirrorCx: 118 },
  { id: 'knee', label: 'Knee', view: 'both', cx: 84, cy: 196, r: 11, mirrorCx: 116 },
  { id: 'ankle', label: 'Ankle & Foot', view: 'both', cx: 84, cy: 248, r: 10, mirrorCx: 116 }
];

/**
 * Accessible Interactive Body Map (PRD Phase 1)
 * Reusable across Exercise Library, Injuries, and Onboarding.
 */
export default function BodyMap({ selectedRegion = null, onSelectRegion }) {
  const [view, setView] = useState('front');

  const visibleRegions = BODY_REGIONS.filter((r) => r.view === 'both' || r.view === view);

  const handleToggle = (regionId) => {
    if (!onSelectRegion) return;
    onSelectRegion(selectedRegion === regionId ? null : regionId);
  };

  const handleKeyDown = (e, regionId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle(regionId);
    }
  };

  return (
    <div
      className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3"
      role="region"
      aria-label="Interactive body region selector"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('front')}
            aria-pressed={view === 'front'}
            className={`px-3 py-1 rounded-full text-xs font-bold transition ${
              view === 'front'
                ? 'bg-stone-900 text-white'
                : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
            }`}
          >
            Front View
          </button>
          <button
            type="button"
            onClick={() => setView('back')}
            aria-pressed={view === 'back'}
            className={`px-3 py-1 rounded-full text-xs font-bold transition ${
              view === 'back'
                ? 'bg-stone-900 text-white'
                : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
            }`}
          >
            Back View
          </button>
        </div>

        {selectedRegion && (
          <button
            type="button"
            onClick={() => onSelectRegion?.(null)}
            className="text-xs font-mono font-bold text-[#D95338] hover:underline"
          >
            Clear ({selectedRegion.replace('_', ' ')})
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <svg
          viewBox="0 0 200 280"
          className="w-40 h-56 shrink-0 select-none"
          aria-label={`Human body ${view} view diagram`}
        >
          {/* Minimalist anatomical silhouette */}
          <circle cx="100" cy="28" r="16" fill="#EAE6DC" stroke="#A8A29E" strokeWidth="1.5" />
          <rect
            x="72"
            y="52"
            width="56"
            height="92"
            rx="14"
            fill="#EAE6DC"
            stroke="#A8A29E"
            strokeWidth="1.5"
          />
          <line
            x1="68"
            y1="62"
            x2="48"
            y2="148"
            stroke="#D5CFBF"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <line
            x1="132"
            y1="62"
            x2="152"
            y2="148"
            stroke="#D5CFBF"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <line
            x1="84"
            y1="142"
            x2="84"
            y2="252"
            stroke="#D5CFBF"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <line
            x1="116"
            y1="142"
            x2="116"
            y2="252"
            stroke="#D5CFBF"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {visibleRegions.map((region) => {
            const isSelected = selectedRegion === region.id;
            const fill = isSelected ? '#D95338' : '#FFFFFF';
            const stroke = isSelected ? '#A6331E' : '#57534E';
            return (
              <g
                key={region.id}
                role="button"
                tabIndex={0}
                aria-label={`Filter by ${region.label}`}
                aria-pressed={isSelected}
                onClick={() => handleToggle(region.id)}
                onKeyDown={(e) => handleKeyDown(e, region.id)}
                className="cursor-pointer focus:outline-none"
              >
                <circle
                  cx={region.cx}
                  cy={region.cy}
                  r={region.r}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="2"
                />
                {region.mirrorCx && (
                  <circle
                    cx={region.mirrorCx}
                    cy={region.cy}
                    r={region.r}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth="2"
                  />
                )}
              </g>
            );
          })}
        </svg>

        <div className="flex flex-wrap gap-2">
          {BODY_REGIONS.map((region) => {
            const isSelected = selectedRegion === region.id;
            return (
              <button
                key={region.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleToggle(region.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-[#D95338] text-white shadow-sm'
                    : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-400'
                }`}
              >
                {region.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
