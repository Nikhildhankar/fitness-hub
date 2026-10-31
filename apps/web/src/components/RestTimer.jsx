import React, { useState, useEffect, useRef } from 'react';

/**
 * Rest Timer component with countdown display, quick presets (60s, 90s, 120s, 180s),
 * adjust +/- 30s buttons, and completion callback.
 */
export function RestTimer({
  initialSeconds = 90,
  autoStart = false,
  onComplete,
}) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(autoStart);
  const timerRef = useRef(null);

  useEffect(() => {
    if (isRunning && secondsLeft > 0) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            if (onComplete) onComplete();
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [isRunning, secondsLeft, onComplete]);

  const setPreset = (secs) => {
    setSecondsLeft(secs);
    setIsRunning(true);
  };

  const adjustTime = (delta) => {
    setSecondsLeft((s) => Math.max(0, s + delta));
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[24px] p-5 text-center text-stone-900 shadow-sm flex flex-col justify-between">
      <div>
        <div className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
          Rest Interval
        </div>
        <div
          className={`text-4xl font-mono font-extrabold text-stone-900 my-2 tracking-tight ${secondsLeft === 0 ? 'fh-soft-pulse text-[#D95338]' : ''}`}
          data-testid="timer-display"
        >
          {formatTime(secondsLeft)}
        </div>
      </div>

      <div className="flex justify-center items-center space-x-2 my-2">
        <button
          type="button"
          onClick={() => adjustTime(-30)}
          className="fh-press px-3 py-1.5 text-xs bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-bold transition"
          aria-label="Subtract 30 seconds"
        >
          −30s
        </button>
        <button
          type="button"
          onClick={() => setIsRunning(!isRunning)}
          className={`fh-press px-5 py-2 text-xs sm:text-sm font-extrabold rounded-xl transition shadow-sm ${
            isRunning
              ? 'bg-amber-600 hover:bg-amber-700 text-white'
              : 'bg-stone-900 hover:bg-stone-800 text-white'
          }`}
        >
          {isRunning ? 'Pause' : 'Start Timer'}
        </button>
        <button
          type="button"
          onClick={() => adjustTime(30)}
          className="fh-press px-3 py-1.5 text-xs bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-bold transition"
          aria-label="Add 30 seconds"
        >
          +30s
        </button>
      </div>

      {/* Quick Presets */}
      <div className="flex justify-center space-x-1.5 pt-3 border-t border-stone-100">
        {[60, 90, 120, 180].map((presetSecs) => (
          <button
            key={presetSecs}
            type="button"
            onClick={() => setPreset(presetSecs)}
            className="fh-press px-2.5 py-1 text-xs bg-stone-50 hover:bg-stone-200 border border-stone-200 rounded-lg text-stone-700 font-mono font-bold transition"
          >
            {presetSecs}s
          </button>
        ))}
      </div>
    </div>
  );
}

export default RestTimer;
