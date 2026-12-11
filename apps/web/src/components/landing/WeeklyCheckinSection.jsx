import React, { useState } from 'react';

export default function WeeklyCheckinSection({ onOpenCheckInModal }) {
  const [selectedPain, setSelectedPain] = useState(3);

  return (
    <section
      id="check-ins"
      className="py-20 max-w-7xl mx-auto px-4 sm:px-8 border-b border-stone-200"
    >
      <div className="mb-12">
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
          Weekly check-in
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight mb-4">
          Once a week. Weight, <br className="hidden sm:inline" /> photos, pain.
        </h2>
        <p className="text-stone-600 text-base sm:text-lg max-w-2xl leading-relaxed">
          Photos are your choice, private by default, never judged or scored, and deletable any
          time. Prefer no numbers? Mindset mode hides them.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Check-in Preview Card */}
        <div className="lg:col-span-6 bg-white border border-stone-300 rounded-[28px] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex justify-between items-center pb-3 border-b border-stone-100">
            <h3 className="font-extrabold text-lg text-stone-900">Check-in</h3>
            <span className="text-xs font-mono text-stone-400">Week 6</span>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">Weight (kg)</label>
            <input
              type="text"
              readOnly
              value="72.4"
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 bg-stone-50 text-sm font-semibold text-stone-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-2">
              Pain this week (0 to 10)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedPain(num)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition ${
                    selectedPain === num
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-2">Photos (optional)</label>
            <div className="grid grid-cols-3 gap-3">
              {['Front', 'Side', 'Back'].map((angle) => (
                <div
                  key={angle}
                  className="h-28 rounded-xl border-2 border-dashed border-stone-300 flex flex-col items-center justify-center text-xs text-stone-400 font-medium bg-stone-50"
                >
                  <span>📷</span>
                  <span className="mt-1">{angle}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={onOpenCheckInModal}
            className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-bold transition shadow-sm"
          >
            Save check-in
          </button>
        </div>

        {/* Right: Photo Timeline & Is It Working */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#FAF8F5] border border-stone-300 rounded-[28px] p-6 sm:p-8 shadow-sm">
            <div className="flex justify-between items-center text-xs font-bold text-stone-500 mb-4">
              <span>Photo timeline</span>
              <span className="text-stone-400 font-normal">Sample layout</span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 mb-2">
              {[
                { week: 'Week 1', bg: 'bg-stone-200/70' },
                { week: 'Week 3', bg: 'bg-stone-200/70' },
                { week: 'Week 5', bg: 'bg-stone-200/70' },
                { week: 'Week 6', bg: 'bg-stone-200/70' }
              ].map((item, idx) => (
                <div key={idx} className="space-y-1.5 text-center">
                  <div
                    className={`h-24 sm:h-28 rounded-xl ${item.bg} border border-stone-300/80 flex items-center justify-center text-stone-400 text-xs`}
                  >
                    🔒
                  </div>
                  <span className="text-[11px] font-mono text-stone-500">{item.week}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Is it working? */}
          <div className="bg-white border border-stone-300 rounded-[28px] p-6 sm:p-8 shadow-sm space-y-3">
            <h3 className="font-extrabold text-lg text-stone-900">Is it working?</h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              A plain-language summary of weight trend, strength, consistency and pain. It says “not
              enough data yet” instead of guessing.
            </p>

            <div className="h-14 w-full bg-stone-50 rounded-xl p-2 flex items-center justify-between border border-stone-200 px-4">
              <span className="text-xs font-mono text-stone-500">7-day strength avg</span>
              <svg className="w-36 h-8 text-[#D95338]" viewBox="0 0 100 24" fill="none">
                <path
                  d="M0 20 L25 18 L50 12 L75 10 L100 4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="100" cy="4" r="3" fill="currentColor" />
              </svg>
              <span className="text-xs font-bold text-emerald-700">+4.2%</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
