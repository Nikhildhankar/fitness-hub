import React, { useState, useEffect } from 'react';

/**
 * Coach Context Transparency Modal (COACH-03, COACH-08, S-74)
 *
 * Provides users complete visibility and granular control over what the AI coach sees:
 * - Granular toggles for workouts, measurements, readiness, health profile, and injuries
 * - Real-time live redacted JSON preview (S-74)
 * - Daily quota usage meter (S-40)
 * - Clear notice that photos and DOB are permanently excluded from AI processing
 */

const SOURCE_LABELS = {
  workouts: {
    title: 'Workouts & Sets',
    description: 'Past 4 weeks of training sessions, exercises, sets, reps, and RPE.'
  },
  measurements: {
    title: 'Body Measurements',
    description: '7-day rolling weight average, waist, chest, and hip circumferences.'
  },
  readiness: {
    title: 'Readiness Ratings',
    description: 'Past 7 days of sleep, soreness, and energy self-ratings.'
  },
  health_profile: {
    title: 'Health & Goals Profile',
    description: 'Primary training goal, experience level, equipment, and weekly frequency.'
  },
  injuries: {
    title: 'Active Injuries',
    description: 'Injury areas, sides, and severity used to enforce safety and substitution rules.'
  }
};

export default function CoachContextModal({ isOpen, onClose, contextData, onUpdateContext }) {
  const [sources, setSources] = useState([]);
  const [preview, setPreview] = useState({});
  const [usage, setUsage] = useState({ messages: 0, limit: 30 });
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (contextData) {
      setSources(contextData.sources || []);
      setPreview(contextData.preview || {});
      setUsage(contextData.usageToday || { messages: 0, limit: 30 });
    }
  }, [contextData]);

  if (!isOpen) return null;

  const handleToggle = async (type) => {
    const updated = sources.map((s) => (s.type === type ? { ...s, enabled: !s.enabled } : s));
    setSources(updated);

    if (onUpdateContext) {
      setSaving(true);
      try {
        const res = await onUpdateContext(updated);
        if (res) {
          if (res.sources) setSources(res.sources);
          if (res.preview) setPreview(res.preview);
          if (res.usageToday) setUsage(res.usageToday);
        }
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
      } catch (err) {
        console.error('Failed to update coach context sources:', err);
      } finally {
        setSaving(false);
      }
    }
  };

  const usagePercent = Math.min(100, Math.round((usage.messages / (usage.limit || 30)) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-context-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950/40">
          <div>
            <h2 id="coach-context-title" className="text-xl font-bold flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Coach Context & Privacy
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Control what data the AI coach can see. Changes take effect immediately.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Privacy Guarantee Banner */}
          <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 flex items-start gap-3 text-emerald-200">
            <span className="text-emerald-400 text-lg">🛡️</span>
            <div className="text-xs space-y-1">
              <div className="font-semibold text-emerald-300">
                Permanent Privacy Guarantees (S-74)
              </div>
              <div>
                Your <strong>private photos</strong>, <strong>date of birth</strong>, and clinician
                diagnostic notes are <strong>permanently excluded</strong> from AI processing and
                cannot be viewed by the model under any settings.
              </div>
            </div>
          </div>

          {/* Daily Quota Meter */}
          <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-300">Daily Message Quota</span>
              <span className="text-slate-400 font-mono">
                {usage.messages} / {usage.limit} messages used
              </span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  usagePercent >= 90
                    ? 'bg-rose-500'
                    : usagePercent >= 70
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${usagePercent}%` }}
              ></div>
            </div>
          </div>

          {/* Granular Source Switches */}
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Context Sources
            </div>
            <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-950/30 overflow-hidden">
              {sources.map((s) => {
                const meta = SOURCE_LABELS[s.type] || {
                  title: s.type,
                  description: ''
                };
                return (
                  <div
                    key={s.type}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-slate-800/20 transition"
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="text-sm font-medium text-slate-200">{meta.title}</div>
                      <div className="text-xs text-slate-400">{meta.description}</div>
                      {s.lastSentAt && (
                        <div className="text-[10px] text-slate-500">
                          Last sent: {new Date(s.lastSentAt).toLocaleTimeString()}
                        </div>
                      )}
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={() => handleToggle(s.type)}
                        disabled={saving}
                        className="sr-only peer"
                        aria-label={`Toggle ${meta.title}`}
                      />
                      <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                );
              })}
            </div>
            {saveSuccess && (
              <div className="text-xs text-emerald-400 text-right animate-fade-in">
                ✓ Context preferences saved
              </div>
            )}
          </div>

          {/* Live Redacted JSON Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Live Prompt Data Preview (Redacted)
              </span>
              <span className="text-[10px] text-slate-500 font-mono">JSON</span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto max-h-48 text-[11px] font-mono text-emerald-400/90 leading-relaxed">
              <pre>{JSON.stringify(preview, null, 2)}</pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
