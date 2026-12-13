import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProfileSettingsCard from '../components/profile/ProfileSettingsCard.jsx';
import SecuritySettingsCard from '../components/profile/SecuritySettingsCard.jsx';
import ReminderSettingsCard from '../components/ReminderSettingsCard.jsx';
import DataExportCard from '../components/DataExportCard.jsx';
import { applyTheme, getStoredTheme } from '../lib/theme.js';

function SettingsSection({ id, icon, title, subtitle, badge, isOpen, onToggle, danger, children }) {
  return (
    <div
      className={`rounded-2xl border transition overflow-hidden ${
        danger
          ? 'bg-white border-stone-200 hover:border-red-300 dark:border-stone-700 dark:hover:border-red-800'
          : 'bg-white border-stone-200 dark:border-stone-700'
      }`}
    >
      <button
        type="button"
        id={`settings-toggle-${id}`}
        aria-expanded={isOpen}
        aria-controls={`settings-panel-${id}`}
        onClick={onToggle}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-stone-50/70 dark:hover:bg-slate-800/40 transition"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-base shrink-0">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`font-extrabold text-sm sm:text-base ${
                  danger ? 'text-rose-600' : 'text-stone-900'
                }`}
              >
                {title}
              </span>
              {badge && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 truncate mt-0.5">{subtitle}</p>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="text-xs font-mono font-bold text-stone-500 shrink-0 px-2"
        >
          {isOpen ? '▾' : '▸'}
        </span>
      </button>

      {isOpen && (
        <div
          id={`settings-panel-${id}`}
          role="region"
          aria-labelledby={`settings-toggle-${id}`}
          className="px-5 pb-5 pt-2 border-t border-stone-100"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage({ onOpenCsvImport, onOpenAccountDelete }) {
  const { user, updateConsents } = useAuth();
  const { showToast } = useToast();
  const [openSection, setOpenSection] = useState(null);
  const [themeMode, setThemeMode] = useState(() => getStoredTheme());

  useEffect(() => {
    const onThemeUpdated = (e) => {
      setThemeMode(e?.detail || getStoredTheme());
    };
    window.addEventListener('fh-theme-updated', onThemeUpdated);
    const grantedConsentCount = ['health_data', 'photos', 'reminders'].filter(
      (k) => consents[k]
    ).length;

    return () => window.removeEventListener('fh-theme-updated', onThemeUpdated);
  }, []);

  const toggleSection = (id) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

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

  const grantedConsentCount = ['health_data', 'photos', 'reminders'].filter(
    (k) => consents[k]
  ).length;

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div>
        <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
          Account &amp; Privacy
        </div>
        <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
          Settings &amp; Profile
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Select any category below to configure your profile, appearance, security, or data.
        </p>
      </div>

      {/* Systematic Expandable Settings List */}
      <div className="space-y-3">
        {/* 1. Athlete Profile & Equipment */}
        <SettingsSection
          id="profile"
          icon="🏋️"
          title="Athlete Profile &amp; Equipment"
          subtitle="Goal, experience, available gear, units, timezone, and language"
          badge={user?.goal ? user.goal : 'Profile'}
          isOpen={openSection === 'profile'}
          onToggle={() => toggleSection('profile')}
        >
          <ProfileSettingsCard embedded />
        </SettingsSection>

        {/* 2. Appearance & Theme */}
        <SettingsSection
          id="appearance"
          icon="🌓"
          title="Appearance &amp; Theme"
          subtitle="Switch between System default, Light, and Dark mode"
          badge={themeMode === 'system' ? 'Auto' : themeMode === 'dark' ? 'Dark' : 'Light'}
          isOpen={openSection === 'appearance'}
          onToggle={() => toggleSection('appearance')}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <p className="text-xs text-stone-600">
              Choose Light, Dark, or follow your device System default. Saved locally on this
              device.
            </p>
            <div
              role="radiogroup"
              aria-label="Theme Preference"
              className="inline-flex items-center rounded-full bg-stone-100 p-1 border border-stone-200 shrink-0"
            >
              {[
                { id: 'system', label: 'System' },
                { id: 'light', label: 'Light' },
                { id: 'dark', label: 'Dark' }
              ].map((opt) => {
                const active = themeMode === opt.id;
                const grantedConsentCount = ['health_data', 'photos', 'reminders'].filter(
                  (k) => consents[k]
                ).length;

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
                        : 'text-stone-700 hover:text-stone-950'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </SettingsSection>

        {/* 3. Security & 2FA */}
        <SettingsSection
          id="security"
          icon="🔐"
          title="Security &amp; 2FA"
          subtitle="Password, TOTP authenticator, backup codes, and active sessions"
          badge={user?.totpEnabled ? '2FA On' : '2FA Off'}
          isOpen={openSection === 'security'}
          onToggle={() => toggleSection('security')}
        >
          <SecuritySettingsCard embedded />
        </SettingsSection>

        {/* 4. Privacy & Consent Ledger */}
        <SettingsSection
          id="privacy"
          icon="🛡️"
          title="Privacy &amp; Consent Ledger"
          subtitle="Manage health data, progress photos, and reminder permissions"
          badge={`${grantedConsentCount}/3 granted`}
          isOpen={openSection === 'privacy'}
          onToggle={() => toggleSection('privacy')}
        >
          <div className="space-y-3 pt-2">
            <p className="text-xs text-stone-500">
              Each consent is recorded with timestamp and version. Withdrawable at any time; takes
              effect on next request.
            </p>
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
                <div key={item.key} className="pt-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-stone-900 text-xs sm:text-sm">{item.title}</div>
                    <div className="text-xs text-stone-500">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleConsent(item.key)}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition shrink-0 ${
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
        </SettingsSection>

        {/* 5. Reminders & Notifications */}
        <SettingsSection
          id="reminders"
          icon="🔔"
          title="Reminders &amp; Cadence"
          subtitle="Scheduled workout and weekly check-in reminder timing"
          isOpen={openSection === 'reminders'}
          onToggle={() => toggleSection('reminders')}
        >
          <div className="pt-2">
            <ReminderSettingsCard
              embedded
              onSaved={async (s) => {
                showToast('Reminder schedule updated.');
                return s;
              }}
            />
          </div>
        </SettingsSection>

        {/* 6. Data Export & CSV Import */}
        <SettingsSection
          id="data"
          icon="📦"
          title="Data Export &amp; CSV Import"
          subtitle="Download your JSON/CSV archive or import past workout logs"
          isOpen={openSection === 'data'}
          onToggle={() => toggleSection('data')}
        >
          <div className="space-y-4 pt-2">
            <DataExportCard
              embedded
              onExportRequested={() => {
                showToast('Export initiated! Download will be available shortly.');
              }}
            />
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-stone-900 text-sm">Workout CSV Import</div>
                <p className="text-xs text-stone-500">
                  Import past workout logs from Strong, Hevy, or custom CSV spreadsheets.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="px-4 py-2 rounded-full border border-stone-300 text-stone-800 text-xs font-bold transition shrink-0"
              >
                Import CSV File →
              </button>
            </div>
          </div>
        </SettingsSection>

        {/* 7. Account Deletion */}
        <SettingsSection
          id="danger"
          icon="⚠️"
          title="Delete Account"
          subtitle="7-day grace window followed by 30-day crypto-shredding purge"
          danger
          isOpen={openSection === 'danger'}
          onToggle={() => toggleSection('danger')}
        >
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-red-800/80">
              Permanently schedule account deletion. Your encryption keys, progress photos, and
              records will be purged after the grace period.
            </p>
            <button
              type="button"
              onClick={onOpenAccountDelete}
              className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-sm shrink-0"
            >
              Delete Account
            </button>
          </div>
        </SettingsSection>
      </div>
    </div>
  );
}
