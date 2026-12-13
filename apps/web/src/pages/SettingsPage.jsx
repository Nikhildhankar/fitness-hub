import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProfileSettingsCard from '../components/profile/ProfileSettingsCard.jsx';
import SecuritySettingsCard from '../components/profile/SecuritySettingsCard.jsx';
import ReminderSettingsCard from '../components/ReminderSettingsCard.jsx';
import DataExportCard from '../components/DataExportCard.jsx';
import { applyTheme, getStoredTheme } from '../lib/theme.js';

export default function SettingsPage({ onOpenCsvImport, onOpenAccountDelete }) {
  const { user, updateConsents } = useAuth();
  const { showToast } = useToast();
  const [themeMode, setThemeMode] = useState(() => getStoredTheme());

  const handleSelectTheme = (nextMode) => {
    const applied = applyTheme(nextMode);
    setThemeMode(applied);
    const label = applied === 'system' ? 'System default' : applied === 'dark' ? 'Dark' : 'Light';
    showToast(`Theme set to ${label}.`);
  };

  const [consents, setConsents] = useState(
    user?.consents || {
      health_data: true,
      media_upload: true,
      photos: true,
      reminders: true
    }
  );

  const handleToggleConsent = async (key) => {
    const updated = { ...consents, [key]: !consents[key] };
    setConsents(updated);
    updateConsents(updated);

    try {
      await fetch('/api/v1/consents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          consentType: key,
          granted: updated[key],
          policyVersion: '1.0'
        })
      });
      showToast(`Consent for "${key}" updated in append-only ledger.`);
    } catch {
      showToast(`Consent for "${key}" updated locally.`);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div>
        <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
          Account & Privacy
        </div>
        <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
          Settings & Profile
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Customize your athlete profile, training equipment, security credentials, and data
          privacy.
        </p>
      </div>

      {/* 1. Athlete Profile & Training Setup */}
      <ProfileSettingsCard />

      {/* 1b. Appearance & Dark Mode (PRD Phase 2) */}
      <div className="bg-white dark:bg-charcoal-900 border border-stone-200 dark:border-stone-700 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
            Appearance
          </span>
          <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-base">
            Theme Preference
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Choose Light, Dark, or follow your device System default.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Theme Preference"
          className="inline-flex items-center rounded-full bg-stone-100 dark:bg-charcoal-800 p-1 border border-stone-200 dark:border-stone-700 shrink-0"
        >
          {[
            { id: 'system', label: 'System' },
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' }
          ].map((opt) => {
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectTheme(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  active
                    ? 'bg-[#D95338] text-white shadow-sm'
                    : 'text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Password & 2FA Security */}
      <SecuritySettingsCard />

      {/* 3. Append-only Consent Ledger (PRD A2, 7.3) */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Privacy Ledger
            </span>
            <h3 className="font-extrabold text-stone-900 text-lg">
              Append-Only Consent Ledger (PLAT-02)
            </h3>
            <p className="text-xs text-stone-500">
              Each consent is recorded with timestamp and version. Withdrawable at any time; takes
              effect on next request.
            </p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
            DPDP Compliant
          </span>
        </div>

        <div className="divide-y divide-stone-100 space-y-3">
          {[
            {
              key: 'health_data',
              title: 'Health & Injury Data',
              desc: 'Permits storing pain ratings, injury updates, and rehab logs. Encrypted at rest.'
            },
            {
              key: 'photos',
              title: 'Private Progress Photos',
              desc: 'Allows uploading private check-in photos. Signed links expire in 10 minutes. Never shared or analysed.'
            },
            {
              key: 'reminders',
              title: 'Workout & Check-In Reminders',
              desc: 'Enables email reminders for scheduled training sessions and weekly reviews.'
            }
          ].map((item) => (
            <div key={item.key} className="pt-3 flex items-center justify-between">
              <div>
                <div className="font-bold text-stone-900 text-xs sm:text-sm">{item.title}</div>
                <div className="text-xs text-stone-500">{item.desc}</div>
              </div>
              <button
                type="button"
                onClick={() => handleToggleConsent(item.key)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  consents[item.key]
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-stone-200 text-stone-600'
                }`}
              >
                {consents[item.key] ? 'Granted' : 'Revoked'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Reminder Settings & Data Export Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ReminderSettingsCard
          onSaved={async (s) => {
            showToast('Reminder schedule updated.');
            return s;
          }}
        />
        <DataExportCard
          onExportRequested={() => {
            showToast('Export initiated! Download will be available shortly.');
          }}
        />
      </div>

      {/* 5. Workout CSV Import (PRD W10) */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-stone-400 uppercase">
            Data Portability
          </span>
          <h3 className="font-extrabold text-stone-900 text-base">Workout CSV Import (PLAT-07)</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Import past workout logs from Strong, Hevy, or custom CSV spreadsheets with automatic
            schema verification.
          </p>
        </div>
        <button
          onClick={onOpenCsvImport}
          className="px-5 py-2.5 rounded-full border border-stone-300 hover:border-stone-400 text-stone-800 text-xs font-bold transition"
        >
          Import CSV File →
        </button>
      </div>

      {/* 6. Account Deletion & Crypto-Shredding (PRD A4, 7.3) */}
      <div className="bg-red-50/60 border border-red-200 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-red-600 uppercase">
            Irreversible Action
          </span>
          <h3 className="font-extrabold text-red-950 text-base">
            Account Deletion & Crypto-Shredding
          </h3>
          <p className="text-xs text-red-800/80 mt-0.5">
            7-day grace window before 30-day crypto-shredding purge of all encryption keys, photos,
            and records.
          </p>
        </div>
        <button
          onClick={onOpenAccountDelete}
          className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-sm"
        >
          Delete Account
        </button>
      </div>
    </div>
  );
}
