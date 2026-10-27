import React, { useState } from 'react';
import { ProgressSummaryCard } from '../components/ProgressSummaryCard.jsx';
import { ReadinessWidget } from '../components/ReadinessWidget.jsx';

export default function ProgressPage({ onOpenWeeklyCheckIn }) {
  const [mindsetMode, setMindsetMode] = useState(false);

  const personalRecords = [
    { exercise: 'Box Squat (Neutral Stance)', weight: '100 kg', reps: '8 reps', date: '2026-10-24', tag: 'Est. 1RM: 124 kg' },
    { exercise: 'Romanian Deadlift', weight: '120 kg', reps: '8 reps', date: '2026-10-20', tag: 'Est. 1RM: 148 kg' },
    { exercise: 'Chest Supported Dumbbell Row', weight: '36 kg', reps: '10 reps', date: '2026-10-18', tag: 'Volume PR: 1,080 kg' },
  ];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Tracking & Recovery
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Progress & Recovery Trends
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Objective 7-day average metrics without physique judgment or aesthetic scores.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setMindsetMode(!mindsetMode)}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition ${
              mindsetMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {mindsetMode ? '✓ Mindset Mode (Numbers Hidden)' : 'Mindset Mode: Off'}
          </button>

          <button
            onClick={onOpenWeeklyCheckIn}
            className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition"
          >
            Log Weekly Check-In
          </button>
        </div>
      </div>

      {/* Readiness & Progress Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5">
          <ReadinessWidget
            onSave={async (r) => {
              console.log('Saved readiness:', r);
              return { recommendation: 'train_as_planned', reason: 'High energy and low soreness reported' };
            }}
          />
        </div>

        <div className="md:col-span-7">
          <ProgressSummaryCard
            mindsetMode={mindsetMode}
            onToggleMindsetMode={() => setMindsetMode(!mindsetMode)}
            summary={{
              dataSufficient: true,
              weightAvg7d: [72.4, 72.3, 72.2, 72.1],
              measurements: { waist: 81 },
              consistency: { consistencyScore: 94, sessionsCompleted: 4 },
              painTrend: [4, 3, 3, 2],
              statements: [
                'Consistency score is 94% over the last 14 days.',
                'Right knee pain trend improved from 4/10 to 2/10 during warmups.',
                'All workout loads adhered to Phase 2 Rebuild limits.',
              ],
            }}
          />
        </div>
      </div>

      {/* Personal Records Table (PRD W8) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <h3 className="font-bold text-stone-900 text-base">Personal Records & Strength Trends</h3>
            <p className="text-xs text-stone-500">Calculated identically client and server-side</p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100 text-stone-600 font-bold">
            Verified
          </span>
        </div>

        <div className="divide-y divide-stone-100">
          {personalRecords.map((pr, i) => (
            <div key={i} className="py-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-stone-900 text-sm">{pr.exercise}</div>
                <div className="text-stone-500 font-mono">Achieved on {pr.date}</div>
              </div>
              <div className="text-right">
                <div className="font-extrabold text-[#D95338] text-sm">
                  {mindsetMode ? 'PR Active' : `${pr.weight} × ${pr.reps}`}
                </div>
                <div className="text-stone-400 font-mono text-[11px]">{pr.tag}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Private Photo Timeline Preview (PRD P2, P3, P4) */}
      <div className="bg-[#FAF8F5] border border-stone-300 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-bold text-stone-900 text-base">Private Photo Timeline</h3>
            <p className="text-xs text-stone-500">
              AES-256 encrypted, private S3 storage, signed links expire in 10 minutes. Never judged by AI.
            </p>
          </div>
          <span className="text-xs font-mono text-stone-400">Zero AI Vision</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {['Week 1', 'Week 3', 'Week 5', 'Week 6'].map((wk) => (
            <div
              key={wk}
              className="h-32 rounded-xl bg-white border border-stone-200 flex flex-col items-center justify-center p-3 text-center"
            >
              <span className="text-xl text-stone-400">🔒</span>
              <span className="font-mono text-xs text-stone-700 font-bold mt-2">{wk}</span>
              <span className="text-[10px] text-stone-400 font-mono">Encrypted</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
