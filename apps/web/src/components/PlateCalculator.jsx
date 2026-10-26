import React, { useState } from 'react';
import { calculatePlates } from '@fitness-hub/rules';

const PLATE_COLORS = {
  25: 'bg-red-600 text-white border-red-700',
  20: 'bg-blue-600 text-white border-blue-700',
  15: 'bg-yellow-500 text-slate-950 border-yellow-600',
  10: 'bg-emerald-600 text-white border-emerald-700',
  5: 'bg-slate-100 text-slate-900 border-slate-300',
  2.5: 'bg-slate-800 text-slate-200 border-slate-600',
  1.25: 'bg-slate-400 text-slate-950 border-slate-500',
};

/**
 * Visual plate loading calculator for Olympic barbells.
 */
export function PlateCalculator({ initialWeight = 100 }) {
  const [targetWeight, setTargetWeight] = useState(initialWeight);
  const [barWeight, setBarWeight] = useState(20);

  const result = calculatePlates({
    targetWeightKg: targetWeight,
    barWeightKg: barWeight,
  });

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-slate-100 shadow">
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-lg text-slate-100">Plate Calculator</h3>
        {/* Bar selection */}
        <div className="flex space-x-1">
          <button
            type="button"
            onClick={() => setBarWeight(20)}
            className={`px-2.5 py-1 text-xs font-semibold rounded ${
              barWeight === 20 ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            20kg Bar
          </button>
          <button
            type="button"
            onClick={() => setBarWeight(15)}
            className={`px-2.5 py-1 text-xs font-semibold rounded ${
              barWeight === 15 ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            15kg Bar
          </button>
        </div>
      </div>

      {/* Target weight input */}
      <div className="mb-4">
        <label className="block text-xs font-medium text-slate-400 mb-1">Target Weight (kg)</label>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setTargetWeight((w) => Math.max(barWeight, w - 2.5))}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-bold"
          >
            -
          </button>
          <input
            type="number"
            step="2.5"
            value={targetWeight}
            onChange={(e) => setTargetWeight(parseFloat(e.target.value) || 0)}
            className="w-full text-center py-1.5 bg-slate-800 border border-slate-700 rounded text-slate-100 font-bold focus:outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => setTargetWeight((w) => w + 2.5)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-bold"
          >
            +
          </button>
        </div>
      </div>

      {/* Per side plates summary */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 mb-3">
        <div className="text-xs uppercase text-slate-400 font-semibold mb-2">Each Side Loading:</div>
        {result.perSide.length === 0 ? (
          <div className="text-sm text-slate-400 italic">Empty bar (no plates needed)</div>
        ) : (
          <div className="flex flex-wrap gap-2 items-center">
            {result.perSide.map((item) => (
              <span
                key={item.plate}
                className={`px-2.5 py-1 rounded text-xs font-bold border shadow-sm ${
                  PLATE_COLORS[item.plate] || 'bg-slate-700 text-white'
                }`}
              >
                {item.count} × {item.plate}kg
              </span>
            ))}
          </div>
        )}

        {result.remainderKg > 0 && (
          <div className="mt-2 text-xs text-amber-400">
            ⚠️ Remainder unmatchable with available plates: {result.remainderKg}kg
          </div>
        )}
      </div>

      <div className="text-xs text-slate-400 text-center">
        Total Loaded: <strong className="text-slate-100 font-semibold">{result.totalWeightKg}kg</strong> (Bar: {result.barWeightKg}kg + Plates: {result.totalWeightKg - result.barWeightKg}kg)
      </div>
    </div>
  );
}

export default PlateCalculator;
