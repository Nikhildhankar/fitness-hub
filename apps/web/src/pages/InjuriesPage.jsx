import React, { useState } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import InjuryIntakeModal from '../components/injury/InjuryIntakeModal.jsx';

export default function InjuriesPage() {
  const { navigate } = useRouter();
  const { user, updateInjuries } = useAuth();
  const { showToast } = useToast();

  const [injuries, setInjuries] = useState(
    user?.activeInjuries || [
      {
        id: 'inj-knee-1',
        area: 'knee_r',
        name: 'Right Knee (Patellar Tendon)',
        severity: 4,
        status: 'recovering',
        clinicianConfirmed: true,
        onsetDate: '2026-08-15',
        cause: 'High volume on walking lunges and box jumps.',
        diagnosis: 'Patellar Tendinopathy',
      },
    ]
  );

  const [resolvedInjuries, setResolvedInjuries] = useState([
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

  const [isIntakeOpen, setIsIntakeOpen] = useState(false);

  const handleUpdateStatus = (id, newStatus) => {
    if (newStatus === 'resolved') {
      const target = injuries.find((i) => i.id === id);
      if (target) {
        setInjuries((prev) => prev.filter((i) => i.id !== id));
        setResolvedInjuries((prev) => [
          {
            ...target,
            status: 'resolved',
            resolvedDate: new Date().toISOString().slice(0, 10),
            preventionWeeksLeft: 8,
          },
          ...prev,
        ]);
        updateInjuries(injuries.filter((i) => i.id !== id));
        showToast(`Marked "${target.name}" resolved. 8-week prevention guard activated.`);
        return;
      }
    }

    const updated = injuries.map((inj) => (inj.id === id ? { ...inj, status: newStatus } : inj));
    setInjuries(updated);
    updateInjuries(updated);
    showToast(`Updated injury status to ${newStatus}.`);
  };

  const handleRemoveInjury = (id) => {
    const updated = injuries.filter((i) => i.id !== id);
    setInjuries(updated);
    updateInjuries(updated);
    showToast('Injury record removed.');
  };

  const handleInjurySaved = (newInjury) => {
    const updated = [newInjury, ...injuries.filter((i) => i.area !== newInjury.area)];
    setInjuries(updated);
    updateInjuries(updated);
  };

  const [effectsModalInjury, setEffectsModalInjury] = useState(null);

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Injury Steering & Safety
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Injury Profile & Log
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Log sore spots once. The engine automatically skips or modifies risky movements everywhere.
          </p>
        </div>

        <button
          onClick={() => setIsIntakeOpen(true)}
          className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition shrink-0"
        >
          + Log New Sore Spot / Injury
        </button>
      </div>

      {/* Physio Rehab Bridge Card */}
      <div className="bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-3xl p-6 sm:p-7 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
            <span>Clinical Protocols</span>
            <span>•</span>
            <span>Phased Recovery</span>
          </div>
          <h3 className="text-base font-extrabold text-white tracking-tight">
            Physio Rehab & Return-to-Sport Ladder
          </h3>
          <p className="text-xs text-stone-300 max-w-xl">
            Access your 4-phase clinician-reviewed exercises, flare-up mitigation protocols, and objective symptom timelines.
          </p>
        </div>
        <button
          onClick={() => navigate('/rehab')}
          className="px-5 py-2.5 rounded-full bg-white hover:bg-stone-100 text-stone-900 text-xs font-bold transition shrink-0 shadow-sm"
        >
          Open Physio Rehab →
        </button>
      </div>

      {/* Active Injuries List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Active & Recovering Sore Spots ({injuries.length})
          </h3>
          <span className="text-xs text-stone-400 font-mono">Modifies workouts automatically</span>
        </div>

        {injuries.length === 0 ? (
          <div className="p-8 text-center border-2 border-dashed border-stone-200 rounded-3xl bg-white space-y-2">
            <span className="text-3xl">🎉</span>
            <h4 className="font-bold text-stone-900 text-sm">No Active Sore Spots Reported</h4>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              All exercises in the library and workout builder are currently cleared for full loading.
            </p>
          </div>
        ) : (
          injuries.map((inj) => (
            <div
              key={inj.id}
              className="bg-white border-2 border-stone-900 rounded-3xl p-6 sm:p-7 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                <div className="flex items-center space-x-3">
                  <span className="w-9 h-9 rounded-full bg-orange-100 text-[#D95338] flex items-center justify-center font-bold text-sm">
                    !
                  </span>
                  <div>
                    <h4 className="font-extrabold text-lg text-stone-900">{inj.name}</h4>
                    <div className="text-xs text-stone-500 font-mono">
                      Onset: {inj.onsetDate} • {inj.clinicianConfirmed ? `Confirmed: ${inj.diagnosis || 'Clinical'}` : 'Self-Reported'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                    Severity: {inj.severity}/10
                  </span>
                  <span className="text-xs px-3 py-1 rounded-full font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
                    {inj.status}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-xs sm:text-sm text-stone-700 leading-relaxed">
                <p>
                  <strong>Aggravating Factor:</strong> {inj.cause || 'Mechanical load sensitivity during movement.'}
                </p>
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    🛡️ <strong>Rule Active:</strong> Contraindicated movements are blocked or modified.
                  </span>
                  <button
                    type="button"
                    onClick={() => setEffectsModalInjury(inj)}
                    className="text-xs font-bold text-[#D95338] hover:underline shrink-0"
                  >
                    Why are exercises hidden? (PRD F4.3) →
                  </button>
                </div>
              </div>

              {/* Status Update Actions */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-stone-100">
                <span className="text-stone-400 font-mono">Prompted on weekly check-ins</span>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleUpdateStatus(inj.id, 'recovering')}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 font-semibold text-stone-700 hover:bg-stone-50 transition"
                  >
                    Mark Recovering
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(inj.id, 'resolved')}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white font-bold hover:bg-stone-800 transition shadow-sm"
                  >
                    Mark Resolved ✓
                  </button>
                  <button
                    onClick={() => handleRemoveInjury(inj.id)}
                    className="px-2 py-1 text-stone-400 hover:text-rose-600 font-mono text-xs"
                    title="Delete record"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 8-Week Lighter Prevention Window for Resolved Injuries (PRD I4) */}
      <div className="space-y-4 pt-4 border-t border-stone-200">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            8-Week Prevention Guard (Resolved Injuries)
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Lighter monitoring rules prevent premature volume spikes on healed joints.
          </p>
        </div>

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
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase">
              Guarded
            </span>
          </div>
        ))}
      </div>

      {/* Per-Injury Exercise Effects Modal (PRD F4.3, I3) */}
      {effectsModalInjury && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-stone-100 flex justify-between items-start bg-stone-50/60">
              <div>
                <span className="text-[10px] font-mono font-bold text-[#D95338] uppercase">
                  Safety Rule Engine Breakdown (PRD F4.3, I3)
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-1">
                  Exercise Effects for {effectsModalInjury.name}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  How our deterministic clinical rules protect this anatomical area in workout planning.
                </p>
              </div>
              <button
                onClick={() => setEffectsModalInjury(null)}
                className="text-stone-400 hover:text-stone-700 font-mono text-sm p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Skipped / Blocked Exercises */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Strictly Blocked / Hidden from Picker
                  </h4>
                </div>
                <div className="divide-y divide-stone-100 border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2 text-rose-950">
                  <div>
                    <strong>High Shear Movements:</strong> Barbell Back Squats (past 90°), Walking Lunges with torso lean, Sissy Squats.
                    <p className="text-[11px] text-rose-800 mt-0.5">
                      <strong>Clinical Rationale:</strong> Excessive patellofemoral compressive force or subacromial impingement angle.
                    </p>
                  </div>
                </div>
              </div>

              {/* Modified / Sparing Exercises */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Permitted with Modification & Substitute
                  </h4>
                </div>
                <div className="divide-y divide-stone-100 border border-amber-200 rounded-xl bg-amber-50/40 p-3 space-y-2 text-amber-950">
                  <div>
                    <strong>Box Squat (Neutral Shin)</strong> → Replaces free back squats.
                    <p className="text-[11px] text-amber-800 mt-0.5">Keeps tibia vertical, reducing anterior patellar shear by up to 40%.</p>
                  </div>
                  <div className="pt-2">
                    <strong>Romanian Deadlift (Barbell/DB)</strong> → Replaces quad-dominant lunges.
                    <p className="text-[11px] text-amber-800 mt-0.5">Hip-dominant hinge emphasizing posterior chain recruitment.</p>
                  </div>
                </div>
              </div>

              {/* Allowed / Cleared Exercises */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Fully Cleared & Recommended
                  </h4>
                </div>
                <div className="border border-emerald-200 rounded-xl bg-emerald-50/40 p-3 text-emerald-950">
                  Glute Bridges, Chest-Supported DB Rows, Bench Press, Lat Pulldowns, Seated Leg Curls, and RKC Planks.
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-stone-100 bg-stone-50 flex justify-end">
              <button
                onClick={() => setEffectsModalInjury(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-900 text-white font-bold text-xs"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Injury Intake Modal */}
      <InjuryIntakeModal
        isOpen={isIntakeOpen}
        onClose={() => setIsIntakeOpen(false)}
        onInjurySaved={handleInjurySaved}
      />
    </div>
  );
}

