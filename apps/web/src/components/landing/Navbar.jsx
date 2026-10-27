import React from 'react';

export default function Navbar({ onOpenApp, isAppView, onToggleView }) {
  const scrollTo = (id) => {
    if (isAppView && onToggleView) {
      onToggleView();
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } else {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-[#FBF9F5]/90 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
      <div className="flex items-center space-x-3 cursor-pointer" onClick={() => scrollTo('hero')}>
        <div className="w-7 h-7 rounded-lg bg-stone-900 flex items-center justify-center text-white font-black text-sm">
          ~
        </div>
        <span className="font-extrabold text-lg tracking-tight text-stone-900">Fitness Hub</span>
      </div>

      <nav className="hidden md:flex items-center space-x-7 text-sm font-medium text-stone-600">
        <button onClick={() => scrollTo('skip-engine')} className="hover:text-stone-950 transition">Skip engine</button>
        <button onClick={() => scrollTo('rehab')} className="hover:text-stone-950 transition">Rehab</button>
        <button onClick={() => scrollTo('ai-coach')} className="hover:text-stone-950 transition">AI coach</button>
        <button onClick={() => scrollTo('check-ins')} className="hover:text-stone-950 transition">Check-ins</button>
        <button onClick={() => scrollTo('safety')} className="hover:text-stone-950 transition">Safety</button>
      </nav>

      <div className="flex items-center space-x-3">
        <button
          onClick={onToggleView}
          className="text-xs font-semibold px-3 py-1.5 rounded-full border border-stone-300 hover:border-stone-400 text-stone-700 transition"
        >
          {isAppView ? 'Show Landing' : 'Preview App'}
        </button>

        <button
          onClick={onOpenApp}
          className="bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-full transition shadow-sm"
        >
          Start free
        </button>
      </div>
    </header>
  );
}
