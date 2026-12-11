import React from 'react';

export default function SafetyPrivacySection({ onStartApp }) {
  return (
    <section id="safety" className="py-20 max-w-7xl mx-auto px-4 sm:px-8 space-y-12">
      <div>
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
          Safety and privacy
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight">
          Built to be careful with your <br className="hidden sm:inline" /> body and your data.
        </h2>
      </div>

      {/* 4 Pillars Grid (Page 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Pillar 1 */}
        <div className="bg-white border border-stone-300 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-2">
              Physio-reviewed
            </div>
            <h3 className="text-lg font-extrabold text-stone-900 mb-2">
              Clinical content has a name on it
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Every rule and protocol shows its reviewer, credential, source and date. No sign-off,
              no publish.
            </p>
          </div>
        </div>

        {/* Pillar 2 */}
        <div className="bg-white border border-stone-300 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-2">
              Private photos
            </div>
            <h3 className="text-lg font-extrabold text-stone-900 mb-2">Yours alone</h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Opt-in, encrypted, never shared by link, never analysed or scanned, and gone the
              moment you delete them.
            </p>
          </div>
        </div>

        {/* Pillar 3 */}
        <div className="bg-white border border-stone-300 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-2">
              Your data
            </div>
            <h3 className="text-lg font-extrabold text-stone-900 mb-2">
              Export or erase in one tap
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Download everything, or delete your account and every photo with it. You control what
              the app sees.
            </p>
          </div>
        </div>

        {/* Pillar 4 */}
        <div className="bg-white border border-stone-300 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-2">
              Rule-Based Safety
            </div>
            <h3 className="text-lg font-extrabold text-stone-900 mb-2">
              Never guesses with injuries
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Every workout is checked against strict clinical skip rules and human-reviewed physio
              protocols first.
            </p>
          </div>
        </div>
      </div>

      {/* Red Flags Alert Banner (Page 4) */}
      <div className="bg-amber-50 border border-amber-300/80 rounded-2xl p-4 sm:p-5 flex items-start space-x-3 text-amber-950 text-xs sm:text-sm leading-relaxed">
        <span className="text-lg text-amber-700 font-bold shrink-0">⚠</span>
        <div>
          <span className="font-bold">Red flags stop everything.</span> Sudden severe pain,
          numbness, chest pain, or a recent trauma pauses plan generation and shows reviewed
          guidance on getting care. You acknowledge it before continuing.
        </div>
      </div>

      {/* Hero Burnt Orange CTA Banner (Page 4) */}
      <div className="bg-[#D95338] text-white rounded-[32px] p-8 sm:p-14 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="space-y-3 max-w-xl">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Free. Private. Built around you.
          </h2>
          <p className="text-white/90 text-sm sm:text-base font-medium leading-relaxed">
            No cards, no ads, no nutrition tracking. Just a smarter way to keep training when
            something hurts.
          </p>
        </div>

        <button
          onClick={onStartApp}
          className="px-8 py-4 rounded-full bg-stone-950 hover:bg-stone-900 text-white font-extrabold text-sm sm:text-base transition shadow-lg whitespace-nowrap"
        >
          Create my account
        </button>
      </div>
    </section>
  );
}
