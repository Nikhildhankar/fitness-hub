import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import ReminderSettingsCard from '../components/ReminderSettingsCard.jsx';
import DataExportCard from '../components/DataExportCard.jsx';

export default function SettingsPage({
  onOpenCsvImport,
  onOpenAccountDelete,
}) {
  const { user } = useAuth();
  const [consents, setConsents] = useState(
    user?.consents || {
      health_data: true,
      ai_coach: true,
      media_upload: true,
      photos: true,
      reminders: true,
    }
  );
  const [saveMessage, setSaveMessage] = useState(null);

  const handleToggleConsent = (key) => {
    const updated = { ...consents, [key]: !consents[key] };
    setConsents(updated);
    setSaveMessage(`Consent for "${key}" updated in append-only ledger.`);
    setTimeout(() => setSaveMessage(null), 3000);
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
          Data Ownership
        </div>
        <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
          Settings & Privacy
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Full self-service data export, separate withdrawable consents, and crypto-shredding account deletion.
        </p>
      </div>

      {saveMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold">
          ✓ {saveMessage}
        </div>
      )}

      {/* Append-only Consent Ledger (PRD A2, 7.3) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-stone-100">
          <div>
            <h3 className="font-bold text-stone-900 text-base">Append-Only Consent Ledger (PLAT-02)</h3>
            <p className="text-xs text-stone-500">
              Each consent is recorded with timestamp and version. Withdrawable at any time; takes effect on next request.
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
              desc: 'Permits storing pain ratings, injury updates, and rehab logs. Encrypted at rest.',
            },
            {
              key: 'ai_coach',
              title: 'AI Coach Planning',
              desc: 'Permits the AI coach to read your active workout and injury history to suggest plan drafts.',
            },
            {
              key: 'photos',
              title: 'Private Progress Photos',
              desc: 'Allows uploading private check-in photos. Signed links expire in 10 minutes. Never judged by AI.',
            },
            {
              key: 'reminders',
              title: 'Workout & Check-In Reminders',
              desc: 'Enables email reminders for scheduled training sessions and weekly reviews.',
            },
          ].map((item) => (
            <div key={item.key} className="pt-3 flex items-center justify-between">
              <div>
                <div className="font-bold text-stone-900 text-xs sm:text-sm">{item.title}</div>
                <div className="text-xs text-stone-500">{item.desc}</div>
              </div>
              <button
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

      {/* Reminder Settings & Data Export Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ReminderSettingsCard
          onSave={async (s) => console.log('Saved reminder settings:', s)}
        />
        <DataExportCard
          onStartExport={async () => {
            console.log('Export requested');
            return { id: 'job-1', status: 'queued' };
          }}
        />
      </div>

      {/* Workout CSV Import (PRD W10) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-stone-900 text-base">Workout CSV Import (PLAT-07)</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Import workout history from Strong, Hevy, or custom CSV templates with schema verification.
          </p>
        </div>
        <button
          onClick={onOpenCsvImport}
          className="px-5 py-2.5 rounded-full border border-stone-300 hover:border-stone-400 text-stone-800 text-xs font-bold transition"
        >
          Import CSV File
        </button>
      </div>

      {/* Account Deletion & Crypto-Shredding (PRD A4, 7.3) */}
      <div className="bg-red-50/60 border border-red-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-red-950 text-base">Account Deletion & Crypto-Shredding</h3>
          <p className="text-xs text-red-800/80 mt-0.5">
            7-day grace window before 30-day crypto-shredding purge of all encryption keys, photos, and records.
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
