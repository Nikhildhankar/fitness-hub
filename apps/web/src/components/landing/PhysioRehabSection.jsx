import React, { useState } from 'react';

export default function PhysioRehabSection({ onOpenRehabModal }) {
  const [motionChecked, setMotionChecked] = useState(false);

  return (
    <section id="rehab" className="py-20 max-w-7xl mx-auto px-4 sm:px-8 border-b border-stone-200">
      <div className="mb-12">
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
          Physio rehab and stretching
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight mb-4">
          Not “do some stretches”. A <br className="hidden sm:inline" /> phased way back.
        </h2>
        <p className="text-stone-600 text-base sm:text-lg max-w-2xl leading-relaxed">
          Each injury follows four phases. You move up only when every criterion is met and you say
          so. Pain climbs or a flare-up hits, and you step back one phase, no guilt attached.
        </p>
      </div>

      {/* 4 Phase Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        {/* Phase 1 */}
        <div className="bg-[#FAF8F5] border border-stone-300 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-3">
              <span className="text-emerald-700 tracking-wider">DONE</span>
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                1
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-900 mb-2">Calm</h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-4">
              Settle pain. Gentle range, easy holds.
            </p>
          </div>
          <div className="text-[11px] font-mono text-stone-400">
            [DOSE · set by reviewing physio]
          </div>
        </div>

        {/* Phase 2: Active / You Are Here */}
        <div className="bg-white border-2 border-stone-900 rounded-2xl p-5 shadow-lg flex flex-col justify-between relative">
          <div className="absolute -top-3 left-5 bg-[#D95338] text-white text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full shadow-sm">
            Active Phase
          </div>
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-3 pt-1">
              <span className="text-[#D95338] tracking-wider">YOU ARE HERE</span>
              <span className="w-6 h-6 rounded-full bg-orange-100 text-[#D95338] flex items-center justify-center font-bold">
                2
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-900 mb-2">Rebuild</h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-4">
              Wake the muscles up. Light, slow, controlled.
            </p>
          </div>
          <div className="text-[11px] font-mono text-stone-400">
            [DOSE · set by reviewing physio]
          </div>
        </div>

        {/* Phase 3: Locked */}
        <div className="bg-[#FAF8F5]/60 border border-stone-200 rounded-2xl p-5 flex flex-col justify-between opacity-80">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-stone-400 mb-3">
              <span className="tracking-wider">LOCKED</span>
              <span className="w-6 h-6 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center font-bold">
                3
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-700 mb-2">Load</h3>
            <p className="text-xs sm:text-sm text-stone-500 leading-relaxed mb-4">
              Add weight and range in steps.
            </p>
          </div>
          <div className="text-[11px] font-mono text-stone-400">
            [DOSE · set by reviewing physio]
          </div>
        </div>

        {/* Phase 4: Locked */}
        <div className="bg-[#FAF8F5]/60 border border-stone-200 rounded-2xl p-5 flex flex-col justify-between opacity-80">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-stone-400 mb-3">
              <span className="tracking-wider">LOCKED</span>
              <span className="w-6 h-6 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center font-bold">
                4
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-stone-700 mb-2">Return</h3>
            <p className="text-xs sm:text-sm text-stone-500 leading-relaxed mb-4">
              Back to full lifts, with staged checks.
            </p>
          </div>
          <div className="text-[11px] font-mono text-stone-400">
            [DOSE · set by reviewing physio]
          </div>
        </div>
      </div>

      {/* Advancement Gate & Feature highlights */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Left: Ready for Phase 3 checklist */}
        <div className="md:col-span-6 bg-white border border-stone-300 rounded-2xl p-6 sm:p-8 shadow-sm">
          <h3 className="text-lg font-bold text-stone-900 mb-1">Ready for Phase 3?</h3>
          <p className="text-xs text-stone-500 mb-5">The app never advances you on its own.</p>

          <div className="space-y-3.5 mb-6">
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-xs">
              <span className="font-medium text-emerald-900">
                ✓ Pain at or under 3/10 for 5 consecutive sessions
              </span>
              <span className="font-bold text-emerald-700">Met</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-xs">
              <span className="font-medium text-emerald-900">✓ At least 14 days in this phase</span>
              <span className="font-bold text-emerald-700">Met</span>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs cursor-pointer hover:bg-stone-100 transition">
              <div className="flex items-center space-x-2.5">
                <input
                  type="checkbox"
                  checked={motionChecked}
                  onChange={(e) => setMotionChecked(e.target.checked)}
                  className="rounded text-[#D95338] focus:ring-[#D95338]"
                />
                <span className="font-medium text-stone-800">
                  Self-check of pain-free range of motion
                </span>
              </div>
              <span
                className={
                  motionChecked ? 'font-bold text-emerald-700' : 'font-bold text-amber-700'
                }
              >
                {motionChecked ? 'Met' : 'Open'}
              </span>
            </label>
          </div>

          <button
            onClick={onOpenRehabModal}
            className={`w-full py-3 rounded-full text-xs sm:text-sm font-bold transition ${
              motionChecked
                ? 'bg-[#D95338] hover:bg-[#C2432B] text-white shadow-md'
                : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
            }`}
          >
            {motionChecked ? 'Confirm Advancement to Phase 3' : 'Not yet. 1 criterion left'}
          </button>
        </div>

        {/* Right: Also built in */}
        <div className="md:col-span-6 bg-[#FAF8F5] border border-stone-300 rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
          <h3 className="text-lg font-bold text-stone-900 mb-4">Also built in</h3>
          <ul className="space-y-3.5 text-xs sm:text-sm text-stone-700">
            <li className="flex items-start space-x-2.5">
              <span className="text-[#D95338] font-bold">•</span>
              <span>
                <strong>Prehab blocks</strong> that guard the area after you are healed, for 8 weeks
              </span>
            </li>
            <li className="flex items-start space-x-2.5">
              <span className="text-[#D95338] font-bold">•</span>
              <span>
                <strong>Flare-up plan</strong> with a one-tap step back and what to do today
              </span>
            </li>
            <li className="flex items-start space-x-2.5">
              <span className="text-[#D95338] font-bold">•</span>
              <span>
                <strong>Trigger patterns</strong> once three flare-ups give it something to learn
                from
              </span>
            </li>
            <li className="flex items-start space-x-2.5">
              <span className="text-[#D95338] font-bold">•</span>
              <span>
                <strong>Clinician mode</strong>: enter your physio’s protocol and it overrides ours
              </span>
            </li>
            <li className="flex items-start space-x-2.5">
              <span className="text-[#D95338] font-bold">•</span>
              <span>
                <strong>Physio report as a PDF</strong> to take to your next appointment
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
