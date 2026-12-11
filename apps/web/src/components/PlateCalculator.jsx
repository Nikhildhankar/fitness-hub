import React, { useState } from 'react';
import { calculatePlates } from '@fitness-hub/rules';

const PLATE_COLORS = {
  25: 'bg-red-600 text-white border-red-700',
  20: 'bg-blue-600 text-white border-blue-700',
  15: 'bg-yellow-500 text-stone-950 border-yellow-600',
  10: 'bg-emerald-600 text-white border-emerald-700',
  5: 'bg-stone-100 text-stone-900 border-stone-300',
  2.5: 'bg-stone-800 text-stone-100 border-stone-700',
  1.25: 'bg-stone-400 text-stone-950 border-stone-500'
};

/**
 * Visual plate loading calculator for Olympic barbells.
 */
export function PlateCalculator({ initialWeight = 100 }) {
  const [targetWeight, setTargetWeight] = useState(initialWeight);
  const [barWeight, setBarWeight] = useState(20);

  const result = calculatePlates({
    targetWeightKg: targetWeight,
    barWeightKg: barWeight
  });

  return (
    <div className="bg-white border-2 border-stone-900 rounded-[24px] p-5 text-stone-900 shadow-sm">
      <div className="flex justify-between items-center mb-3">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
            Studio Tool
          </span>
          <h3 className="font-extrabold text-base text-stone-900">Plate Calculator</h3>
        </div>
        {/* Bar selection */}
        <div className="flex space-x-1 bg-stone-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setBarWeight(20)}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
              barWeight === 20
                ? 'bg-stone-900 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            20kg Bar
          </button>
          <button
            type="button"
            onClick={() => setBarWeight(15)}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
              barWeight === 15
                ? 'bg-stone-900 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            15kg Bar
          </button>
        </div>
      </div>

      {/* Target weight input */}
      <div className="mb-4">
        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
          Target Barbell Load (kg)
        </label>
        <div className="flex items-center space-x-1.5">
          <button
            type="button"
            onClick={() => setTargetWeight((w) => Math.max(barWeight, w - 2.5))}
            className="w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
          >
            −
          </button>
          <input
            type="number"
            step="2.5"
            value={targetWeight}
            onChange={(e) => setTargetWeight(parseFloat(e.target.value) || 0)}
            className="w-full text-center py-2 bg-stone-50 border border-stone-300 rounded-xl text-stone-900 font-mono font-extrabold text-lg focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white"
          />
          <button
            type="button"
            onClick={() => setTargetWeight((w) => w + 2.5)}
            className="w-9 h-9 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 rounded-xl text-stone-800 font-extrabold transition text-base"
          >
            +
          </button>
        </div>
      </div>

      {/* Per side plates summary */}
      <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4 mb-3">
        <div className="text-[10px] uppercase font-mono font-bold tracking-wider text-stone-500 mb-2">
          Each Side Loading:
        </div>
        {result.perSide.length === 0 ? (
          <div className="text-xs text-stone-400 italic">Empty bar (no plates needed)</div>
        ) : (
          <div className="flex flex-wrap gap-2 items-center">
            {result.perSide.map((item) => (
              <span
                key={item.plate}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border shadow-sm ${
                  PLATE_COLORS[item.plate] || 'bg-stone-800 text-white'
                }`}
              >
                {item.count} × {item.plate}kg
              </span>
            ))}
          </div>
        )}

        {result.remainderKg > 0 && (
          <div className="mt-2 text-xs text-amber-700 font-semibold">
            ⚠️ Remainder unmatchable: {result.remainderKg}kg
          </div>
        )}
      </div>

      <div className="text-xs text-stone-500 text-center font-mono">
        Total Loaded: <strong className="text-stone-900 font-bold">{result.totalWeightKg}kg</strong>{' '}
        (Bar: {result.barWeightKg}kg + Plates: {result.totalWeightKg - result.barWeightKg}kg)
      </div>
    </div>
  );
}

export default PlateCalculator;
