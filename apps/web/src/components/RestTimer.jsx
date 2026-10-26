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
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-center text-slate-100 shadow">
      <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">
        Rest Timer
      </div>

      <div className="text-4xl font-mono font-bold text-emerald-400 my-2" data-testid="timer-display">
        {formatTime(secondsLeft)}
      </div>

      <div className="flex justify-center space-x-2 my-3">
        <button
          type="button"
          onClick={() => adjustTime(-30)}
          className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-300 font-semibold"
          aria-label="Subtract 30 seconds"
        >
          -30s
        </button>
        <button
          type="button"
          onClick={() => setIsRunning(!isRunning)}
          className={`px-4 py-1 text-sm font-semibold rounded ${
            isRunning ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
          } text-white transition`}
        >
          {isRunning ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => adjustTime(30)}
          className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-300 font-semibold"
          aria-label="Add 30 seconds"
        >
          +30s
        </button>
      </div>

      {/* Quick Presets */}
      <div className="flex justify-center space-x-1.5 pt-2 border-t border-slate-800">
        {[60, 90, 120, 180].map((presetSecs) => (
          <button
            key={presetSecs}
            type="button"
            onClick={() => setPreset(presetSecs)}
            className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-300 font-medium"
          >
            {presetSecs}s
          </button>
        ))}
      </div>
    </div>
  );
}

export default RestTimer;
