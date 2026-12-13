import React from 'react';

export default function Footer({ onOpenAccountDelete }) {
  return (
    <footer className="border-t border-stone-200 bg-[#FBF9F5] py-12 px-4 sm:px-8 mt-20">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-stone-500">
        <p className="max-w-xl leading-relaxed">
          Fitness Hub gives general guidance and is not a medical service. It does not diagnose,
          treat or replace your doctor or physiotherapist. If something feels wrong, stop and get
          checked.
        </p>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-medium text-stone-700">
          <a href="/about" className="hover:text-stone-950 transition">
            About
          </a>
          <a href="/changelog" className="hover:text-stone-950 transition">
            Changelog
          </a>
          <a href="/safety" className="hover:text-stone-950 transition">
            Safety
          </a>
          <a href="/privacy" className="hover:text-stone-950 transition">
            Privacy
          </a>
          <button onClick={onOpenAccountDelete} className="hover:text-rose-600 transition">
            Delete my data
          </button>
        </div>
      </div>
    </footer>
  );
}
