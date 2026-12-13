import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const GOALS = [
  {
    id: 'hypertrophy',
    label: 'Hypertrophy',
    desc: 'Focus on muscle volume and progressive overload'
  },
  {
    id: 'strength',
    label: 'Strength',
    desc: 'Prioritize neurological strength and compound lifts'
  },
  {
    id: 'rehab',
    label: 'Rehab & Joint Sparing',
    desc: 'Prioritize tendon recovery and safe movement modifications'
  },
  {
    id: 'general',
    label: 'General Fitness',
    desc: 'Balanced cardiovascular and muscular conditioning'
  }
];

const EXPERIENCE_LEVELS = [
  { id: 'beginner', label: 'Beginner', desc: '< 1 year training' },
  { id: 'intermediate', label: 'Intermediate', desc: '1–3 years consistent training' },
  { id: 'advanced', label: 'Advanced', desc: '3+ years structured lifting' }
];

const EQUIPMENT_OPTIONS = [
  { id: 'barbell', label: 'Barbell & Plates', icon: '🏋️' },
  { id: 'dumbbell', label: 'Dumbbells', icon: '🔩' },
  { id: 'bench', label: 'Adjustable Bench', icon: '🪑' },
  { id: 'squat_rack', label: 'Squat Rack / Cage', icon: '🧱' },
  { id: 'cable', label: 'Cable Machine', icon: '⚙️' },
  { id: 'pullup_bar', label: 'Pull-Up Bar', icon: '🪜' },
  { id: 'resistance_bands', label: 'Resistance Bands', icon: '🎗️' },
  { id: 'kettlebell', label: 'Kettlebells', icon: '🫖' },
  { id: 'bodyweight', label: 'Bodyweight Only', icon: '🤸' }
];

export default function ProfileSettingsCard({ embedded = false }) {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [goal, setGoal] = useState(user?.goal || 'hypertrophy');
  const [experience, setExperience] = useState(user?.experience || 'intermediate');
  const [equipment, setEquipment] = useState(user?.equipment || ['barbell', 'dumbbell', 'bench']);
  const [maxSessions, setMaxSessions] = useState(user?.maxSessionsPerWeek || 4);
  const [weekStartsOn, setWeekStartsOn] = useState(user?.weekStartsOn ?? 1);
  const [checkInDay, setCheckInDay] = useState(user?.checkInDay ?? 0);
  const [mindsetMode, setMindsetMode] = useState(Boolean(user?.mindsetMode));
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [locale, setLocale] = useState(user?.locale || 'en');
  const [units, setUnits] = useState(user?.units || 'metric');
  const [isSaving, setIsSaving] = useState(false);

  const toggleEquipment = (id) => {
    setEquipment((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        goal,
        experience,
        equipment,
        maxSessionsPerWeek: Number(maxSessions),
        weekStartsOn: Number(weekStartsOn),
        checkInDay: Number(checkInDay),
        mindsetMode,
        timezone,
        locale,
        units
      });
      showToast('Profile and preferences updated successfully!');
    } catch {
      showToast('Failed to update profile. Changes saved locally.', 'warn');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-6 pt-2'
          : 'bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6'
      }
    >
      {!embedded && (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-5 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Account Profile
            </span>
            <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
              Athlete Profile & Training Setup
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Configures your name, equipment owned, and workout generation parameters.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-stone-100 text-stone-700">
            {user?.email}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Name, Language, Timezone and Units */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Display Name / Athlete Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Alex Chen"
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Language / भाषा</label>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
            >
              <option value="en">English (US/UK)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Units</label>
            <select
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
            >
              <option value="metric">Metric (kg / cm)</option>
              <option value="imperial">Imperial (lb / in)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Timezone</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC (Universal)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
              <option value="Europe/London">Europe/London (GMT)</option>
              <option value="Asia/Dubai">Asia/Dubai (GST)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
            </select>
          </div>
        </div>

        {/* Primary Training Goal */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-stone-700">Primary Training Goal</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GOALS.map((g) => {
              const isSelected = goal === g.id;
              return (
                <button
                  type="button"
                  key={g.id}
                  onClick={() => setGoal(g.id)}
                  className={`p-3.5 rounded-2xl text-left border transition ${
                    isSelected
                      ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                      : 'border-stone-200 bg-stone-50/50 hover:bg-stone-100/60 text-stone-800'
                  }`}
                >
                  <div className="font-bold text-xs">{g.label}</div>
                  <div
                    className={`text-[10px] mt-1 leading-snug ${isSelected ? 'text-stone-300' : 'text-stone-500'}`}
                  >
                    {g.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Experience Level & Frequency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700">Experience Level</label>
            <div className="grid grid-cols-3 gap-2">
              {EXPERIENCE_LEVELS.map((exp) => {
                const isSelected = experience === exp.id;
                return (
                  <button
                    type="button"
                    key={exp.id}
                    onClick={() => setExperience(exp.id)}
                    className={`p-3 rounded-xl text-center border transition ${
                      isSelected
                        ? 'border-stone-900 bg-stone-900 text-white font-bold'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 font-medium'
                    }`}
                  >
                    <div className="text-xs">{exp.label}</div>
                    <div
                      className={`text-[9px] mt-0.5 ${isSelected ? 'text-stone-300' : 'text-stone-400'}`}
                    >
                      {exp.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700">Target Sessions / Week</label>
            <div className="flex items-center gap-2">
              {[2, 3, 4, 5, 6].map((num) => (
                <button
                  type="button"
                  key={num}
                  onClick={() => setMaxSessions(num)}
                  className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition ${
                    maxSessions === num
                      ? 'border-[#D95338] bg-[#D95338] text-white shadow-sm'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {num} days
                </button>
              ))}
            </div>
            <div className="flex justify-between items-center text-[10px] text-stone-500 pt-1">
              <span>Week starts on:</span>
              <div className="space-x-2">
                <button
                  type="button"
                  onClick={() => setWeekStartsOn(1)}
                  className={`px-2 py-0.5 rounded ${weekStartsOn === 1 ? 'font-bold bg-stone-200 text-stone-900' : 'text-stone-500'}`}
                >
                  Monday
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStartsOn(0)}
                  className={`px-2 py-0.5 rounded ${weekStartsOn === 0 ? 'font-bold bg-stone-200 text-stone-900' : 'text-stone-500'}`}
                >
                  Sunday
                </button>
              </div>
            </div>
            <div className="flex justify-between items-center text-[10px] text-stone-500 pt-1">
              <span>Check-in Day:</span>
              <select
                value={checkInDay}
                onChange={(e) => setCheckInDay(Number(e.target.value))}
                className="bg-white border border-stone-200 rounded px-2 py-0.5 text-xs text-stone-800 font-bold"
              >
                <option value={0}>Sunday</option>
                <option value={1}>Monday</option>
                <option value={2}>Tuesday</option>
                <option value={3}>Wednesday</option>
                <option value={4}>Thursday</option>
                <option value={5}>Friday</option>
                <option value={6}>Saturday</option>
              </select>
            </div>
          </div>
        </div>

        {/* Equipment Owned Checklist */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold text-stone-700">
              Equipment You Have Access To ({equipment.length} selected)
            </label>
            <span className="text-[10px] text-stone-400">Workout generator filters by these</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {EQUIPMENT_OPTIONS.map((item) => {
              const isChecked = equipment.includes(item.id);
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => toggleEquipment(item.id)}
                  className={`flex items-center space-x-2.5 p-3 rounded-xl border text-left transition ${
                    isChecked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold'
                      : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span className="text-xs flex-1 truncate">{item.label}</span>
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${
                      isChecked ? 'bg-emerald-600 text-white' : 'border border-stone-300'
                    }`}
                  >
                    {isChecked ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mindset Mode Global Switch */}
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-base">🧘</span>
              <h4 className="text-xs font-bold text-amber-950">Mindset Mode (Body Neutrality)</h4>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-200/60 text-amber-900 font-mono font-bold">
                PRD PROG-01
              </span>
            </div>
            <p className="text-[11px] text-amber-900/80 mt-1 max-w-xl">
              Hides weight numbers, body circumference measurements, and 1RM metrics across the
              entire application. Emphasizes consistency streaks, recovery, and pain improvement.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMindsetMode(!mindsetMode)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
              mindsetMode
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-100'
            }`}
          >
            {mindsetMode ? '✓ Mindset Active' : 'Enable Mindset Mode'}
          </button>
        </div>

        {/* Submit Button */}
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-3 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center space-x-2"
          >
            {isSaving ? <span>Saving changes...</span> : <span>Save Profile Changes →</span>}
          </button>
        </div>
      </form>
    </div>
  );
}
