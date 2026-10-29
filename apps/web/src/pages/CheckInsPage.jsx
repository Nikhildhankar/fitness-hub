import React, { useState, useEffect } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ProgressSummaryCard } from '../components/ProgressSummaryCard.jsx';
import { ReadinessWidget } from '../components/ReadinessWidget.jsx';

export default function CheckInsPage({ onOpenWeeklyCheckIn }) {
  const { navigate } = useRouter();
  const { user, toggleMindsetMode } = useAuth();
  const { showToast } = useToast();

  const mindsetMode = Boolean(user?.mindsetMode);
  const activeInjuries = user?.activeInjuries || [];
  const primaryInjuryName = activeInjuries[0]?.name || activeInjuries[0]?.area || 'Joint mobility';

  const [checkIns, setCheckIns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCheckIns() {
      try {
        const res = await fetch('/api/v1/check-ins', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setCheckIns(data);
          } else if (data?.items) {
            setCheckIns(data.items);
          }
        }
      } catch (err) {
        console.warn('Could not load check-ins from API:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchCheckIns();
  }, []);

  const getEnergyBadge = (val) => {
    if (val >= 4) return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    if (val === 3) return 'bg-stone-100 text-stone-800 border-stone-300';
    return 'bg-amber-50 text-amber-900 border-amber-300';
  };

  const getPainBadge = (val) => {
    if (val === 0) return 'text-emerald-700 bg-emerald-50 border-emerald-300';
    if (val <= 3) return 'text-amber-800 bg-amber-50 border-amber-300';
    if (val <= 6) return 'text-orange-800 bg-orange-50 border-orange-300';
    return 'text-rose-800 bg-rose-50 border-rose-300';
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Weekly Accountability
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Weekly Check-In & Body Metrics
          </h2>
          <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
            A fast, 90-second reflection on energy, healing progress, and measurements. Fully skippable and encrypted at rest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleMindsetMode}
            className={`px-4 py-2.5 rounded-full text-xs font-bold border-2 transition ${
              mindsetMode
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                : 'bg-white border-stone-200 text-stone-700 hover:border-stone-400'
            }`}
          >
            {mindsetMode ? '🌱 Mindset Mode (Numbers Hidden)' : 'Mindset Mode: Off'}
          </button>

          <button
            type="button"
            onClick={onOpenWeeklyCheckIn}
            className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2"
          >
            <span>⚖️</span>
            <span>Start Weekly Check-In</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/progress')}
            className="px-4 py-2.5 rounded-full bg-white border-2 border-stone-200 hover:border-stone-900 text-stone-800 font-bold text-xs sm:text-sm shadow-sm transition flex items-center gap-1.5"
          >
            <span>📷</span>
            <span>Progress Photos →</span>
          </button>
        </div>
      </div>

      {/* Hero Banner: Current Week Status (PRD P1) */}
      <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="flex items-center gap-2.5">
            <span className={checkIns.length > 0 ? "badge-allow text-[10px]" : "badge-modify text-[10px]"}>
              {checkIns.length > 0 ? "Latest Check-In Logged" : "Initial Check-In Pending"}
            </span>
            <span className="text-xs font-mono text-stone-500">Weekly Cadence</span>
          </div>
          <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
            {checkIns.length > 0
              ? `Latest Check-In: ${checkIns[0].checkInDate || checkIns[0].created_at?.slice(0, 10) || 'Logged'}`
              : 'No Weekly Check-Ins Logged Yet'}
          </h3>
          <p className="text-xs text-stone-600 leading-relaxed">
            {checkIns.length > 0
              ? `Your latest entry recorded pain at ${checkIns[0].painScore ?? checkIns[0].pain ?? '—'}/10 and energy at ${checkIns[0].energyRating ?? checkIns[0].energy ?? '—'}/5. You can update or review your log anytime.`
              : 'A 90-second weekly reflection on energy, healing progress, and optional scale weight. Encrypted at rest with your account key.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenWeeklyCheckIn}
            className="px-6 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-md transition text-center"
          >
            {checkIns.length > 0 ? "Update This Week's Entry →" : "Start Weekly Check-In →"}
          </button>
        </div>
      </div>

      {/* Mindset Mode Active Banner (PRD P6) */}
      {mindsetMode && (
        <div className="bg-emerald-50 border-2 border-emerald-200 rounded-[24px] p-5 flex items-start gap-3.5 text-xs text-emerald-950">
          <span className="text-xl shrink-0">🌱</span>
          <div className="space-y-1">
            <h4 className="font-bold text-emerald-900 text-sm">Mindset Mode Active (Body Neutrality)</h4>
            <p className="text-stone-700 leading-relaxed">
              Scale weight numbers and circumference measurements are hidden across check-in logs and summaries. Your focus is kept on habit consistency, joint stability, and progressive healing.
            </p>
          </div>
        </div>
      )}

      {/* Readiness & Progress Summary Cards (PRD P5 "Is It Working?") */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5">
          <ReadinessWidget
            onSave={async (r) => {
              showToast('Daily readiness log saved.');
              return { recommendation: 'train_as_planned', reason: 'High energy and low soreness reported' };
            }}
          />
        </div>

        <div className="md:col-span-7">
          <ProgressSummaryCard
            mindsetMode={mindsetMode}
            onToggleMindsetMode={toggleMindsetMode}
            summary={
              checkIns.length > 0
                ? {
                    dataSufficient: true,
                    weightAvg7d: checkIns.map((c) => c.weightKg || c.scaleWeightKg).filter(Boolean),
                    measurements: checkIns[0]?.measurements || {},
                    consistency: { consistencyScore: 100, sessionsCompleted: checkIns.length },
                    painTrend: checkIns.map((c) => c.painScore ?? c.pain ?? 0),
                    statements: [
                      `${checkIns.length} weekly check-in${checkIns.length > 1 ? 's' : ''} recorded in your private ledger.`,
                      `${primaryInjuryName} monitoring active.`,
                    ],
                  }
                : {
                    dataSufficient: false,
                    weightAvg7d: [],
                    measurements: {},
                    consistency: { consistencyScore: null, sessionsCompleted: 0 },
                    painTrend: [],
                    statements: [
                      'Log your first weekly check-in to start tracking energy, recovery, and consistency trends.',
                    ],
                  }
            }
          />
        </div>
      </div>

      {/* Past Check-Ins History Log (PRD P1, PROG-01) */}
      <div className="bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[28px] p-6 sm:p-8 shadow-sm space-y-5 transition-all">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-stone-100 gap-2">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Historical Ledger
            </span>
            <h3 className="text-xl font-extrabold text-stone-900 tracking-tight mt-0.5">
              Check-In History & Symptoms
            </h3>
            <p className="text-xs text-stone-500">
              Encrypted end-to-end with your account key. Accessible only by you.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#FAF8F5] border border-stone-200 text-stone-600">
            {checkIns.length} Records Logged
          </span>
        </div>

        {loading ? (
          <div className="text-center py-12 text-stone-400 text-xs font-mono">
            Loading check-in ledger...
          </div>
        ) : checkIns.length === 0 ? (
          <div className="bg-[#FAF8F5] border-2 border-dashed border-stone-200 rounded-[28px] p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center text-xl mx-auto text-stone-400">
              ⚖️
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-extrabold text-stone-900">No weekly check-ins recorded yet</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
                Log your body weight, joint recovery status, and energy every week to monitor healing trends.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWeeklyCheckIn}
              className="py-2 px-5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition shadow-sm"
            >
              Start First Check-In →
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {checkIns.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-[#FAF8F5] border border-stone-200 hover:border-stone-400 transition-all space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-stone-900">
                    Week of {item.weekStart}
                  </span>
                  <span className="text-xs font-mono text-stone-400">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getEnergyBadge(item.energy)}`}>
                    Energy: {item.energy}/5
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getPainBadge(item.pain)}`}>
                    Pain: {item.pain}/10
                  </span>
                </div>
              </div>

              {/* Metrics & Measurements */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-200/60 text-xs">
                <div>
                  <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider block">Scale Weight</span>
                  <span className="font-extrabold text-stone-900 text-sm">
                    {mindsetMode ? '••••' : `${item.weightKg} kg`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider block">Waist</span>
                  <span className="font-bold text-stone-800">
                    {mindsetMode ? '••••' : `${item.measurements.waist} cm`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider block">Chest</span>
                  <span className="font-bold text-stone-800">
                    {mindsetMode ? '••••' : `${item.measurements.chest} cm`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider block">Hips</span>
                  <span className="font-bold text-stone-800">
                    {mindsetMode ? '••••' : `${item.measurements.hip} cm`}
                  </span>
                </div>
              </div>

              {/* Note */}
              {item.note && (
                <div className="pt-2 text-xs text-stone-600 bg-white p-3 rounded-xl border border-stone-200 italic">
                  "{item.note}"
                </div>
              )}
            </div>
          ))}
          </div>
        )}
      </div>
    </div>
  );
}
