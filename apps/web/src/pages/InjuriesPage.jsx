import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function InjuriesPage({ onOpenNewInjuryModal }) {
  const { user, updateInjuries } = useAuth();
  const [injuries, setInjuries] = useState(
    user?.activeInjuries || [
      {
        id: 'inj-knee-1',
        area: 'knee_r',
        name: 'Right Knee',
        severity: 4,
        status: 'recovering',
        clinicianConfirmed: true,
        onsetDate: '2026-08-15',
        cause: 'Excess volume on lunges and deep squats',
      },
    ]
  );

  const [resolvedInjuries] = useState([
    {
      id: 'inj-wrist-old',
      area: 'wrist_hand_r',
      name: 'Right Wrist Sprain',
      severity: 1,
      status: 'resolved',
      resolvedDate: '2026-09-30',
      preventionWeeksLeft: 4,
    },
  ]);

  const handleUpdateStatus = (id, newStatus) => {
    const updated = injuries.map((inj) =>
      inj.id === id ? { ...inj, status: newStatus } : inj
    );
    setInjuries(updated);
    updateInjuries(updated);
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Injury Steering
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Injury Profile & Log
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Log an injury once. The engine skips risky movements everywhere until you update it.
          </p>
        </div>

        <button
          onClick={onOpenNewInjuryModal}
          className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition"
        >
          + Log New Sore Spot / Injury
        </button>
      </div>

      {/* Active Injuries List */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Active & Recovering Injuries
        </h3>

        {injuries.map((inj) => (
          <div
            key={inj.id}
            className="bg-white border-2 border-stone-900 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
              <div className="flex items-center space-x-3">
                <span className="w-8 h-8 rounded-full bg-orange-100 text-[#D95338] flex items-center justify-center font-bold text-sm">
                  !
                </span>
                <div>
                  <h4 className="font-extrabold text-lg text-stone-900">{inj.name}</h4>
                  <div className="text-xs text-stone-500 font-mono">
                    Onset: {inj.onsetDate} • {inj.clinicianConfirmed ? 'Clinician Confirmed' : 'Self-Reported'}
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                  Severity: {inj.severity}/10
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
                  {inj.status}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              <strong>Reported Cause:</strong> {inj.cause || 'Mechanical load sensitivity during knee flexion.'}
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-stone-100">
              <span className="text-stone-500 font-mono">Status prompt: weekly check-in active</span>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleUpdateStatus(inj.id, 'recovering')}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 font-semibold text-stone-700 hover:bg-stone-50 transition"
                >
                  Mark Recovering
                </button>
                <button
                  onClick={() => handleUpdateStatus(inj.id, 'resolved')}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 text-white font-semibold hover:bg-stone-800 transition"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 8-Week Lighter Prevention Window for Resolved Injuries (PRD I4) */}
      <div className="space-y-4 pt-4 border-t border-stone-200">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          8-Week Prevention Guard (Resolved Injuries)
        </h3>

        {resolvedInjuries.map((res) => (
          <div
            key={res.id}
            className="bg-[#FAF8F5] border border-stone-300 rounded-2xl p-5 flex items-center justify-between text-xs"
          >
            <div>
              <div className="font-bold text-stone-900 text-sm">{res.name} (Resolved)</div>
              <div className="text-stone-500 mt-0.5">
                Lighter preventive rule active for another {res.preventionWeeksLeft} weeks to prevent recurrence.
              </div>
            </div>
            <span className="badge-allow">Guarded</span>
          </div>
        ))}
      </div>
    </div>
  );
}
