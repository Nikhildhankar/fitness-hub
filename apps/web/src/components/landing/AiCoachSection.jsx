import React from 'react';

export default function AiCoachSection({ onOpenCoachDrawer }) {
  return (
    <section id="ai-coach" className="py-20 max-w-7xl mx-auto px-4 sm:px-8 border-b border-stone-200">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left: Value proposition & guarantees */}
        <div className="lg:col-span-6 space-y-6">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            AI Coach
          </div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight leading-[1.1]">
            An AI that shows its <br className="hidden sm:inline" /> homework.
          </h2>
          <p className="text-stone-600 text-base sm:text-lg leading-relaxed">
            It picks easier, same or harder versions from physio-reviewed exercises,
            plans your week around missed days, and tells you why. It never diagnoses
            and never invents exercises.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-stone-800 font-medium">
            <li className="flex items-center space-x-2.5">
              <span className="text-emerald-600 font-bold">✓</span>
              <span>Every suggestion links to the injury and rule behind it</span>
            </li>
            <li className="flex items-center space-x-2.5">
              <span className="text-emerald-600 font-bold">✓</span>
              <span>You choose which data the coach can see, and can switch it off</span>
            </li>
            <li className="flex items-center space-x-2.5">
              <span className="text-emerald-600 font-bold">✓</span>
              <span>Sharp pain or numbness stops the plan and shows safety guidance</span>
            </li>
          </ul>

          <div className="pt-2">
            <button
              onClick={onOpenCoachDrawer}
              className="px-6 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm transition shadow-sm"
            >
              Ask Coach in Live App →
            </button>
          </div>
        </div>

        {/* Right: Mock Chat UI showing homework (Page 3) */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-lg bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl space-y-4">
            {/* User message */}
            <div className="flex justify-end">
              <div className="bg-stone-900 text-white text-xs sm:text-sm font-medium px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[85%]">
                My knee felt tight on the stairs today.
              </div>
            </div>

            {/* Coach Response */}
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-stone-800 leading-relaxed font-normal">
                Logged it. I swapped today’s lunges for step-downs on a low box and
                kept your glute work. Your Phase 2 rehab block stays at the same dose.
              </p>

              {/* WHY THIS Card */}
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-1 font-mono text-[11px] text-stone-700">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  WHY THIS
                </div>
                <div>Injury: R knee · active · sev 4</div>
                <div>Rule: loaded knee flexion → modify</div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={onOpenCoachDrawer}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition"
                >
                  Accept plan
                </button>
                <button
                  onClick={onOpenCoachDrawer}
                  className="px-3.5 py-2 rounded-full border border-stone-300 hover:border-stone-400 text-stone-700 text-xs font-semibold transition"
                >
                  Edit
                </button>
                <button
                  onClick={onOpenCoachDrawer}
                  className="px-3.5 py-2 rounded-full border border-stone-300 hover:border-stone-400 text-stone-700 text-xs font-semibold transition"
                >
                  Why not lunges?
                </button>
              </div>

              <div className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
                General guidance, not personal medical advice. See a clinician if symptoms persist or worsen.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
