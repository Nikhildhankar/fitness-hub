import React, { useState, useEffect } from 'react';

const WEEKDAYS = [
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 }
];

const DEFAULT_SETTINGS = [
  {
    kind: 'workout',
    enabled: true,
    weekdays: [1, 3, 5],
    atLocal: '08:00',
    quietStart: '22:00',
    quietEnd: '07:00',
    channel: 'email'
  },
  {
    kind: 'check_in',
    enabled: true,
    weekdays: [0], // Sunday
    atLocal: '09:00',
    quietStart: '22:00',
    quietEnd: '07:00',
    channel: 'email'
  },
  {
    kind: 'rehab',
    enabled: false,
    weekdays: [1, 2, 3, 4, 5],
    atLocal: '18:00',
    quietStart: '22:00',
    quietEnd: '07:00',
    channel: 'email'
  }
];

/**
 * ReminderSettingsCard
 * Configurable reminders with quiet hours and multi-channel delivery (PLAT-04).
 */
export default function ReminderSettingsCard({ initialSettings, onSaved }) {
  const [settings, setSettings] = useState(
    initialSettings && initialSettings.length > 0 ? initialSettings : DEFAULT_SETTINGS
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialSettings && initialSettings.length > 0) {
      setSettings(initialSettings);
    }
  }, [initialSettings]);

  const updateItem = (kind, field, value) => {
    setSettings((prev) =>
      prev.map((item) => (item.kind === kind ? { ...item, [field]: value } : item))
    );
  };

  const toggleWeekday = (kind, dayValue) => {
    setSettings((prev) =>
      prev.map((item) => {
        if (item.kind !== kind) return item;
        const currentDays = item.weekdays || [];
        const nextDays = currentDays.includes(dayValue)
          ? currentDays.filter((d) => d !== dayValue)
          : [...currentDays, dayValue].sort();
        return { ...item, weekdays: nextDays };
      })
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/reminders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to save reminder settings');
      }

      const updated = await res.json();
      setSettings(updated);
      setMessage('Reminder settings saved successfully');
      if (onSaved) onSaved(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const KIND_LABELS = {
    workout: { title: '🏋️ Workout Reminders', desc: 'Alerts for scheduled workout sessions' },
    check_in: { title: '⚖️ Weekly Check-In', desc: 'Prompts for Sunday progress check-in' },
    rehab: { title: '🩺 Physio & Rehab', desc: 'Reminders for daily physical therapy routines' }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-slate-100">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div>
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <span>⏰</span> Reminder & Notification Preferences
          </h3>
          <p className="text-sm text-slate-400 mt-1">
            Configure multi-channel alerts with respect for quiet hours (PLAT-04).
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-400">
          {message}
        </div>
      )}

      <div className="mt-6 space-y-6">
        {settings.map((item) => {
          const info = KIND_LABELS[item.kind] || { title: item.kind, desc: '' };
          return (
            <div
              key={item.kind}
              className={`p-4 rounded-xl border transition-all ${
                item.enabled
                  ? 'bg-slate-800/60 border-slate-700/80'
                  : 'bg-slate-800/20 border-slate-800/60 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-slate-200">{info.title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{info.desc}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) => updateItem(item.kind, 'enabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {item.enabled && (
                <div className="mt-4 pt-3 border-t border-slate-700/50 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Days of Week:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map((day) => {
                        const isSelected = (item.weekdays || []).includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => toggleWeekday(item.kind, day.value)}
                            className={`px-2.5 py-1 text-xs rounded font-medium transition-colors ${
                              isSelected
                                ? 'bg-blue-600 text-white font-semibold'
                                : 'bg-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1" htmlFor={`${item.kind}-time`}>
                        Preferred Time:
                      </label>
                      <input
                        id={`${item.kind}-time`}
                        type="time"
                        value={item.atLocal || '08:00'}
                        onChange={(e) => updateItem(item.kind, 'atLocal', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1" htmlFor={`${item.kind}-quiet-start`}>
                        Quiet Hours Start:
                      </label>
                      <input
                        id={`${item.kind}-quiet-start`}
                        type="time"
                        value={item.quietStart || '22:00'}
                        onChange={(e) => updateItem(item.kind, 'quietStart', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1" htmlFor={`${item.kind}-quiet-end`}>
                        Quiet Hours End:
                      </label>
                      <input
                        id={`${item.kind}-quiet-end`}
                        type="time"
                        value={item.quietEnd || '07:00'}
                        onChange={(e) => updateItem(item.kind, 'quietEnd', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1" htmlFor={`${item.kind}-channel`}>
                      Delivery Channel:
                    </label>
                    <select
                      id={`${item.kind}-channel`}
                      value={item.channel || 'email'}
                      onChange={(e) => updateItem(item.kind, 'channel', e.target.value)}
                      className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white"
                    >
                      <option value="email">📧 Email Notification</option>
                      <option value="web_push">🔔 Web Push Notification</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium text-sm rounded-lg shadow-md transition-all"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
