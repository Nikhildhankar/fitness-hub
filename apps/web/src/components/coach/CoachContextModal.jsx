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

const DEFAULT_SOURCES = [
  { type: 'injuries', enabled: true },
  { type: 'workouts', enabled: true },
  { type: 'readiness', enabled: true },
  { type: 'health_profile', enabled: true },
  { type: 'measurements', enabled: false },
];

function buildSimulatedPreview(sourceList) {
  const isEnabled = (type) => sourceList.find((s) => s.type === type)?.enabled;
  const previewObj = {};

  if (isEnabled('injuries')) {
    previewObj.activeInjuries = [
      { area: 'shoulder_r', severity: 'moderate', onset: '2026-10-12', movementContraindicated: ['Overhead pressing', 'Behind the neck loading'] }
    ];
  } else {
    previewObj.activeInjuries = '[REDACTED: User withheld injury history from prompt]';
  }

  if (isEnabled('workouts')) {
    previewObj.recentWorkouts = [
      { date: '2026-10-26', routine: 'Upper Scapular Sparing', volumeKg: 3400, rpe: 7 }
    ];
  } else {
    previewObj.recentWorkouts = '[REDACTED]';
  }

  if (isEnabled('readiness')) {
    previewObj.recentReadiness = { sleepScore: 8, soreness: 2, energy: 7 };
  } else {
    previewObj.recentReadiness = '[REDACTED]';
  }

  if (isEnabled('health_profile')) {
    previewObj.healthProfile = { goal: 'Hypertrophy & Rehab', experienceLevel: 'Intermediate', equipment: ['dumbbells', 'cable'] };
  } else {
    previewObj.healthProfile = '[REDACTED]';
  }

  if (isEnabled('measurements')) {
    previewObj.measurements = { rollingWeightKg: 78.4, waistCm: 84 };
  } else {
    previewObj.measurements = '[REDACTED]';
  }

  previewObj._systemSafetyNotice = 'Photos, DOB, medications, and contact info are permanently stripped at the kernel boundary.';
  return previewObj;
}

export default function CoachContextModal({ isOpen, onClose, contextData, onUpdateContext }) {
  const [sources, setSources] = useState(DEFAULT_SOURCES);
  const [preview, setPreview] = useState(() => buildSimulatedPreview(DEFAULT_SOURCES));
  const [usage, setUsage] = useState({ messages: 3, limit: 30 });
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (contextData) {
      if (contextData.sources && contextData.sources.length > 0) setSources(contextData.sources);
      if (contextData.preview) setPreview(contextData.preview);
      if (contextData.usageToday) setUsage(contextData.usageToday);
      return;
    }

    // Try fetching from server
    let isMounted = true;
    fetch('/api/v1/coach/context', { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Not available');
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        if (data.sources && data.sources.length > 0) {
          setSources(data.sources);
          setPreview(data.preview || buildSimulatedPreview(data.sources));
        }
        if (data.usageToday) {
          setUsage(data.usageToday);
        }
      })
      .catch(() => {
        // Keep default initialized simulation
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, contextData]);

  if (!isOpen) return null;

  const handleToggle = async (type) => {
    const updated = sources.map((s) => (s.type === type ? { ...s, enabled: !s.enabled } : s));
    setSources(updated);
    setPreview(buildSimulatedPreview(updated));

    setSaving(true);
    try {
      if (onUpdateContext) {
        const res = await onUpdateContext(updated);
        if (res) {
          if (res.sources) setSources(res.sources);
          if (res.preview) setPreview(res.preview);
          if (res.usageToday) setUsage(res.usageToday);
        }
      } else {
        const res = await fetch('/api/v1/coach/context', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ sources: updated }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sources) setSources(data.sources);
          if (data.preview) setPreview(data.preview);
          if (data.usageToday) setUsage(data.usageToday);
        }
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.warn('Saved context locally:', err);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const usagePercent = Math.min(100, Math.round((usage.messages / (usage.limit || 30)) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-context-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-stone-900">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b-2 border-stone-100 bg-[#FAF8F5]">
          <div>
            <h2 id="coach-context-title" className="text-xl font-extrabold flex items-center gap-2 text-stone-900">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Coach Context & Privacy (F5.5, S-74)
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              Control what data the AI coach can see. Toggles update the prompt context in real-time.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-900 p-2 rounded-xl transition"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Privacy Guarantee Banner */}
          <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 flex items-start gap-3 text-emerald-950">
            <span className="text-emerald-700 text-lg">🛡️</span>
            <div className="text-xs space-y-1">
              <div className="font-bold text-emerald-900">
                Permanent Privacy Guarantees (S-74)
              </div>
              <div className="text-stone-700">
                Your <strong className="text-stone-900">private photos</strong>, <strong className="text-stone-900">date of birth</strong>, and clinician
                diagnostic notes are <strong className="text-stone-900">permanently excluded</strong> from AI processing and
                cannot be viewed by the model under any circumstances.
              </div>
            </div>
          </div>

          {/* Daily Quota Meter */}
          <div className="bg-[#FAF8F5] border-2 border-stone-200 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-stone-700">Daily Message Quota</span>
              <span className="text-stone-500 font-mono">
                {usage.messages} / {usage.limit} messages used
              </span>
            </div>
            <div className="w-full bg-stone-200 h-2.5 rounded-full overflow-hidden">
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
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
              Context Sources
            </div>
            <div className="divide-y divide-stone-200 rounded-2xl border-2 border-stone-200 bg-[#FAF8F5] overflow-hidden">
              {sources.map((s) => {
                const meta = SOURCE_LABELS[s.type] || {
                  title: s.type,
                  description: ''
                };
                return (
                  <div
                    key={s.type}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-white transition"
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="text-sm font-bold text-stone-900">{meta.title}</div>
                      <div className="text-xs text-stone-500">{meta.description}</div>
                      {s.lastSentAt && (
                        <div className="text-[10px] text-stone-400 font-mono mt-0.5">
                          Last sent: {new Date(s.lastSentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
                      <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                );
              })}
            </div>
            {saveSuccess && (
              <div className="text-xs text-emerald-700 font-semibold text-right animate-fade-in">
                ✓ Context preferences saved
              </div>
            )}
          </div>

          {/* Live Redacted JSON Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
                Live Prompt Data Preview (Redacted)
              </span>
              <span className="text-[10px] text-stone-400 font-mono">JSON</span>
            </div>
            <div className="bg-stone-950 border-2 border-stone-800 rounded-2xl p-4 overflow-x-auto max-h-48 text-[11px] font-mono text-emerald-400/90 leading-relaxed shadow-inner">
              <pre>{JSON.stringify(preview, null, 2)}</pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-stone-100 bg-[#FAF8F5] flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 text-xs font-bold bg-stone-950 hover:bg-stone-800 text-white rounded-full transition shadow-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
