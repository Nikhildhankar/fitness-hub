import React, { useState } from 'react';

const RULES_DATA = {
  knee: {
    label: 'Right knee',
    title: 'KNEE · SEVERITY 4',
    pin: { cx: 122, cy: 228 },
    rules: [
      { name: 'Walking lunge', note: 'Deep loaded knee bend', status: 'BLOCK' },
      { name: 'Back squat', note: 'Swap to box squat, shallower range', status: 'MODIFY' },
      { name: 'Leg press', note: 'Allowed with a limited range and a check-in', status: 'WARN' },
      { name: 'Glute bridge', note: 'No knee load', status: 'ALLOW' },
      { name: 'Romanian deadlift', note: 'Hip hinge', status: 'ALLOW' }
    ]
  },
  shoulder: {
    label: 'Left shoulder',
    title: 'SHOULDER · SEVERITY 4',
    pin: { cx: 75, cy: 92 },
    rules: [
      {
        name: 'Overhead barbell press',
        note: 'Vertical press causes subacromial pinch',
        status: 'BLOCK'
      },
      { name: 'Incline dumbbell press', note: 'Swap to 30 deg neutral grip', status: 'MODIFY' },
      {
        name: 'Dumbbell lateral raise',
        note: 'Limit to scaption plane below 80 deg',
        status: 'WARN'
      },
      { name: 'Chest supported row', note: 'Retraction without impingement', status: 'ALLOW' },
      { name: 'Landmine press', note: 'Gentle angled pressing pattern', status: 'ALLOW' }
    ]
  },
  lower_back: {
    label: 'Lower back',
    title: 'LOWER BACK · SEVERITY 4',
    pin: { cx: 100, cy: 152, dashed: true },
    rules: [
      { name: 'Barbell deadlift', note: 'Heavy spinal compression under flexion', status: 'BLOCK' },
      { name: 'Back squat', note: 'Swap to Goblet squat with vertical spine', status: 'MODIFY' },
      { name: 'Bent-over barbell row', note: 'Swap to chest-supported row', status: 'MODIFY' },
      { name: 'Lat pulldown', note: 'Spinal decompression with seated brace', status: 'ALLOW' },
      {
        name: 'Bulgarian split squat',
        note: 'Unilateral vertical loading keeps spine quiet',
        status: 'ALLOW'
      }
    ]
  }
};

export default function SkipEngineInteractive() {
  const [activeSpot, setActiveSpot] = useState('knee');
  const current = RULES_DATA[activeSpot];

  return (
    <section
      id="skip-engine"
      className="py-20 max-w-7xl mx-auto px-4 sm:px-8 border-b border-stone-200"
    >
      <div className="mb-10">
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
          The skip engine
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
          Pick a sore spot. Watch the <br className="hidden sm:inline" /> library change.
        </h2>
      </div>

      {/* Pill selection buttons */}
      <div className="flex flex-wrap gap-2.5 mb-8">
        {Object.entries(RULES_DATA).map(([key, data]) => (
          <button
            key={key}
            onClick={() => setActiveSpot(key)}
            className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
              activeSpot === key
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white border border-stone-300 text-stone-700 hover:border-stone-400'
            }`}
          >
            {data.label}
          </button>
        ))}
      </div>

      {/* Interactive Body Map Card */}
      <div className="bg-[#FAF8F5] border border-stone-300 rounded-[28px] p-6 sm:p-10 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Anatomical Wireframe Figure */}
          <div className="md:col-span-5 flex flex-col items-center justify-center p-4">
            <svg
              viewBox="0 0 200 320"
              className="w-48 sm:w-56 h-auto drop-shadow-sm"
              fill="none"
              stroke="#292524"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Head */}
              <circle cx="100" cy="38" r="24" fill="#FFFFFF" />
              {/* Neck */}
              <line x1="100" y1="62" x2="100" y2="76" />
              {/* Shoulders & Torso */}
              <path
                d="M 64 88 C 76 76 124 76 136 88 L 126 165 C 122 175 78 175 74 165 Z"
                fill="#FFFFFF"
              />
              {/* Left Arm */}
              <path d="M 64 88 L 48 140 L 40 185" />
              {/* Right Arm */}
              <path d="M 136 88 L 152 140 L 160 185" />
              {/* Pelvis & Legs */}
              <path d="M 78 175 L 75 228 L 72 295" />
              <path d="M 122 175 L 125 228 L 128 295" />

              {/* Pinpoint Indicator */}
              {current.pin && (
                <g>
                  {current.pin.dashed ? (
                    <circle
                      cx={current.pin.cx}
                      cy={current.pin.cy}
                      r="12"
                      fill="#D95338"
                      fillOpacity="0.2"
                      stroke="#D95338"
                      strokeWidth="2.5"
                      strokeDasharray="4 3"
                    />
                  ) : (
                    <>
                      <circle
                        cx={current.pin.cx}
                        cy={current.pin.cy}
                        r="11"
                        fill="#D95338"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle
                        cx={current.pin.cx}
                        cy={current.pin.cy}
                        r="18"
                        fill="#D95338"
                        fillOpacity="0.25"
                        stroke="#D95338"
                        strokeWidth="1.5"
                        className="animate-ping"
                      />
                    </>
                  )}
                </g>
              )}
            </svg>

            <p className="text-xs text-stone-500 font-mono mt-4">Dashed ring: lower back (rear)</p>
          </div>

          {/* Rules Panel */}
          <div className="md:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center text-xs font-mono font-bold tracking-widest text-stone-400 mb-5 border-b border-stone-100 pb-3">
              <span>{current.title}</span>
              <span>SAMPLE RULES</span>
            </div>

            <div className="divide-y divide-stone-100 space-y-3">
              {current.rules.map((rule, idx) => (
                <div key={idx} className="pt-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-stone-900 text-sm">{rule.name}</div>
                    <div className="text-xs text-stone-500">{rule.note}</div>
                  </div>
                  <span
                    className={
                      rule.status === 'BLOCK' || rule.status === 'SKIP'
                        ? 'badge-block'
                        : rule.status === 'MODIFY'
                          ? 'badge-modify'
                          : rule.status === 'WARN'
                            ? 'badge-warn'
                            : 'badge-allow'
                    }
                  >
                    {rule.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-stone-100 text-[11px] text-stone-500 leading-normal">
              Illustration only. Real rules are written and signed off by a licensed
              physiotherapist, with their name and review date shown on every one.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
