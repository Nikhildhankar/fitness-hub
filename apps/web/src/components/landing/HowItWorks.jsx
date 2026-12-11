import React from 'react';

export default function HowItWorks() {
  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-8 border-b border-stone-200">
      <div className="mb-14">
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
          How it works
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
          Your injury steers the whole <br className="hidden sm:inline" /> plan.
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        {/* 01 */}
        <div className="space-y-3">
          <div className="text-4xl sm:text-5xl font-extrabold text-[#D95338] tracking-tight">
            01
          </div>
          <h3 className="text-xl font-bold text-stone-900">Log the injury</h3>
          <p className="text-stone-600 text-sm leading-relaxed">
            Pick the area, side and how bad it is. Add a note if you want. Update it whenever it
            changes.
          </p>
        </div>

        {/* 02 */}
        <div className="space-y-3">
          <div className="text-4xl sm:text-5xl font-extrabold text-[#D95338] tracking-tight">
            02
          </div>
          <h3 className="text-xl font-bold text-stone-900">Train safely</h3>
          <p className="text-stone-600 text-sm leading-relaxed">
            Every plan and program skips or swaps what could aggravate it, and tells you why.
          </p>
        </div>

        {/* 03 */}
        <div className="space-y-3">
          <div className="text-4xl sm:text-5xl font-extrabold text-[#D95338] tracking-tight">
            03
          </div>
          <h3 className="text-xl font-bold text-stone-900">Rehab and recover</h3>
          <p className="text-stone-600 text-sm leading-relaxed">
            A phased physio block rides along with your workouts, plus stretching and prehab to keep
            it from flaring back.
          </p>
        </div>
      </div>
    </section>
  );
}
