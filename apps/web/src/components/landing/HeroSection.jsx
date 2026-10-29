import React from 'react';

export default function HeroSection({ onStartInjury, onSeeSkipping }) {
  return (
    <section id="hero" className="py-12 sm:py-20 max-w-7xl mx-auto px-4 sm:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
        {/* Left column: Value Proposition */}
        <div className="lg:col-span-7 space-y-6">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            Free · Works in your browser · No nutrition tracking
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-stone-900 tracking-tight leading-[1.06]">
            Train around it. <br />
            <span className="text-[#D95338]">Heal through it.</span>
          </h1>

          <p className="text-lg sm:text-xl text-stone-600 font-normal leading-relaxed max-w-xl">
            Log an injury once. Every workout then skips what could hurt it,
            swaps in what is safe, and adds the physio rehab and stretching
            that bring it back.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              onClick={onStartInjury}
              className="px-6 py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-sm sm:text-base transition shadow-md shadow-[#D95338]/20"
            >
              Log my first injury
            </button>
            <button
              onClick={onSeeSkipping}
              className="px-6 py-3.5 rounded-full border border-stone-300 hover:border-stone-400 text-stone-800 font-semibold text-sm sm:text-base transition hover:bg-stone-100"
            >
              See how skipping works
            </button>
          </div>
        </div>

        {/* Right column: Interactive Workout Card Preview (Page 1) */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-md bg-white border-2 border-stone-900 rounded-[28px] p-6 shadow-2xl relative">
            {/* Header info */}
            <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider text-stone-500 mb-4">
              <span>Today · Lower Body</span>
              <span>42 min</span>
            </div>

            {/* Injury notice */}
            <div className="flex items-center space-x-2 px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200/80 text-orange-900 text-xs font-medium mb-5">
              <span className="w-4 h-4 rounded-full bg-orange-200 text-orange-800 flex items-center justify-center font-bold text-[10px]">
                i
              </span>
              <span>Right knee · recovering · severity 4</span>
            </div>

            {/* Exercise list with skip tags */}
            <div className="space-y-4 mb-5">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div>
                  <div className="font-bold text-stone-900 text-sm">Walking lunge</div>
                  <div className="text-xs text-stone-500">Loads the knee under bend</div>
                </div>
                <span className="badge-block">Block</span>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div>
                  <div className="font-bold text-stone-900 text-sm">Back squat</div>
                  <div className="text-xs text-stone-500">Box squat to a set depth instead</div>
                </div>
                <span className="badge-modify">Modify</span>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div>
                  <div className="font-bold text-stone-900 text-sm">Leg curl</div>
                  <div className="text-xs text-stone-500">Light and slow. Stop if it bites</div>
                </div>
                <span className="badge-warn">Warn</span>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div>
                  <div className="font-bold text-stone-900 text-sm">Glute bridge</div>
                  <div className="text-xs text-stone-500">Builds support around the knee</div>
                </div>
                <span className="badge-allow">Allow</span>
              </div>

              <div className="flex items-center justify-between pb-1">
                <div>
                  <div className="font-bold text-stone-900 text-sm">Romanian deadlift</div>
                  <div className="text-xs text-stone-500">Hinge pattern, knee stays quiet</div>
                </div>
                <span className="badge-allow">Allow</span>
              </div>
            </div>

            {/* Rehab Block at bottom */}
            <div className="rounded-2xl bg-stone-950 text-white p-3.5 flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">Rehab block · Phase 2</div>
                <div className="text-xs text-stone-400">Before your main lifts</div>
              </div>
              <span className="text-xs font-semibold text-stone-300">8 min</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
