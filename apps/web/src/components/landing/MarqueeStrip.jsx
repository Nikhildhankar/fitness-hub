import React from 'react';

export default function MarqueeStrip() {
  const items = [
    'BLOCK',
    'MODIFY',
    'WARN',
    'ALLOW',
    'REHAB',
    'STRETCH',
    'BLOCK',
    'MODIFY',
    'WARN',
    'ALLOW',
    'REHAB',
    'STRETCH'
  ];

  return (
    <div className="w-full bg-stone-950 text-stone-300 py-3.5 overflow-hidden border-y border-stone-800">
      <div className="flex items-center space-x-8 text-xs font-mono font-bold tracking-[0.25em] whitespace-nowrap animate-pulse">
        {items.map((item, idx) => (
          <React.Fragment key={idx}>
            <span
              className={
                item === 'BLOCK' || item === 'SKIP'
                  ? 'text-rose-400'
                  : item === 'MODIFY'
                    ? 'text-sky-400'
                    : item === 'WARN'
                      ? 'text-amber-400'
                      : item === 'ALLOW'
                        ? 'text-emerald-400'
                        : 'text-stone-300'
              }
            >
              {item}
            </span>
            <span className="text-stone-700">/</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
