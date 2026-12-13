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
export default function ReminderSettingsCard({ initialSettings, onSaved, embedded = false }) {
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
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch('/api/v1/reminders', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.reminders) && data.reminders.length > 0) {
          setSettings(data.reminders);
        }
      })
      .catch(() => {
        // Keep DEFAULT_SETTINGS offline fallback
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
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
    <div
      className={
        embedded
          ? 'text-stone-900'
          : 'bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-sm text-stone-900 transition-all'
      }
    >
      {!embedded && (
        <div className="flex items-center justify-between pb-4 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Notifications
            </span>
            <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2 mt-1">
              <span>⏰</span> Reminder &amp; Notification Preferences
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Configure reminders while respecting your quiet hours.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-4 p-3.5 bg-emerald-50 border-2 border-emerald-300 rounded-2xl text-xs text-emerald-800 font-medium">
          {message}
        </div>
      )}

      <div className="mt-5 space-y-4">
        {settings.map((item) => {
          const info = KIND_LABELS[item.kind] || { title: item.kind, desc: '' };
          return (
            <div
              key={item.kind}
              className={`p-4 rounded-2xl border-2 transition-all ${
                item.enabled
                  ? 'bg-[#FAF8F5] border-stone-300 shadow-sm'
                  : 'bg-[#FAF8F5]/50 border-stone-200 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-stone-900">{info.title}</h4>
                  <p className="text-[11px] text-stone-500 mt-0.5">{info.desc}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) => updateItem(item.kind, 'enabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {item.enabled && (
                <div className="mt-3.5 pt-3 border-t border-stone-200 space-y-3">
                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5">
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
                            className={`px-3 py-1 text-xs rounded-full font-bold transition-colors ${
                              isSelected
                                ? 'bg-stone-900 text-white'
                                : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-400'
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1"
                        htmlFor={`${item.kind}-time`}
                      >
                        Preferred Time:
                      </label>
                      <input
                        id={`${item.kind}-time`}
                        type="time"
                        value={item.atLocal || '08:00'}
                        onChange={(e) => updateItem(item.kind, 'atLocal', e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>

                    <div>
                      <label
                        className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1"
                        htmlFor={`${item.kind}-quiet-start`}
                      >
                        Quiet Start:
                      </label>
                      <input
                        id={`${item.kind}-quiet-start`}
                        type="time"
                        value={item.quietStart || '22:00'}
                        onChange={(e) => updateItem(item.kind, 'quietStart', e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>

                    <div>
                      <label
                        className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1"
                        htmlFor={`${item.kind}-quiet-end`}
                      >
                        Quiet End:
                      </label>
                      <input
                        id={`${item.kind}-quiet-end`}
                        type="time"
                        value={item.quietEnd || '07:00'}
                        onChange={(e) => updateItem(item.kind, 'quietEnd', e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1"
                      htmlFor={`${item.kind}-channel`}
                    >
                      Delivery Channel:
                    </label>
                    <select
                      id={`${item.kind}-channel`}
                      value={item.channel || 'email'}
                      onChange={(e) => updateItem(item.kind, 'channel', e.target.value)}
                      className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-stone-900"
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

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-6 py-2.5 bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 text-white font-bold text-xs rounded-full shadow-md transition-all"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
