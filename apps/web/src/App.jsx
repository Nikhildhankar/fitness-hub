import React, { useState } from 'react';
import { FastSetLogger } from './components/FastSetLogger.jsx';
import { PlateCalculator } from './components/PlateCalculator.jsx';
import { RestTimer } from './components/RestTimer.jsx';
import { PainButtonModal } from './components/PainButtonModal.jsx';
import { ReadinessWidget } from './components/ReadinessWidget.jsx';
import { ProgressSummaryCard } from './components/ProgressSummaryCard.jsx';
import ReminderSettingsCard from './components/ReminderSettingsCard.jsx';
import DataExportCard from './components/DataExportCard.jsx';
import AccountDeletionModal from './components/AccountDeletionModal.jsx';
import CsvImportModal from './components/CsvImportModal.jsx';
import { WeeklyCheckInModal } from './components/WeeklyCheckInModal.jsx';

import CoachChatDrawer from './components/coach/CoachChatDrawer.jsx';
import CoachContextModal from './components/coach/CoachContextModal.jsx';

import RehabPlanCard from './components/rehab/RehabPlanCard.jsx';
import RehabLoggerModal from './components/rehab/RehabLoggerModal.jsx';
import FlareUpModal from './components/rehab/FlareUpModal.jsx';
import ClinicianProtocolModal from './components/rehab/ClinicianProtocolModal.jsx';
import ReturnLadderCard from './components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from './components/rehab/SymptomTrendTimeline.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('workout');
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [isContextModalOpen, setIsContextModalOpen] = useState(false);
  const [isFlareUpOpen, setIsFlareUpOpen] = useState(false);
  const [isClinicianProtocolOpen, setIsClinicianProtocolOpen] = useState(false);
  const [isRehabLoggerOpen, setIsRehabLoggerOpen] = useState(false);
  const [isWeeklyCheckInOpen, setIsWeeklyCheckInOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [isAccountDeleteOpen, setIsAccountDeleteOpen] = useState(false);
  const [mindsetMode, setMindsetMode] = useState(false);

  // Workout state demo
  const [loggedSets, setLoggedSets] = useState([
    { id: '1', setNumber: 1, weightKg: 80, reps: 10, rpe: 7, isWarmup: true },
    { id: '2', setNumber: 2, weightKg: 100, reps: 8, rpe: 8, isWarmup: false },
  ]);

  // Coach messages demo
  const [coachMessages, setCoachMessages] = useState([
    {
      id: 'm1',
      role: 'assistant',
      content: 'Welcome to Fitness Hub Coach! I operate strictly within validated rules and human-reviewed protocols. How can I assist your injury-aware training today?',
      explanation: {
        sourcesUsed: ['injuries', 'active_rehab'],
        rulesCited: ['R-SHOULDER-01: Overhead press modification in Phase 1'],
        decision: 'Protected shoulder loading',
      },
    },
  ]);

  // Rehab demo plan
  const [rehabPlan, setRehabPlan] = useState({
    id: 'plan-101',
    state: 'phase_1',
    currentPhase: {
      id: 'phase-1',
      position: 1,
      name: 'Protect & Sparing',
      goals: ['Symptom control', 'Scapular motor control', 'Avoid painful impingement arc'],
      frequency: 'Daily (10-15 min)',
      stopThreshold: { maxPain: 3, rule: 'Stop immediately if sharp or radiating pain exceeds 3/10' },
    },
  });

  const [rehabProtocol] = useState({
    id: 'proto-shoulder-1',
    title: 'Rotator Cuff & Scapular Sparing Progression',
    area: 'shoulder_r',
    reviewer: {
      name: 'Dr. Vikram Joshi, MPT (Musculoskeletal)',
      registrationNo: 'PT-MH-2018-0442',
    },
  });

  const [criteriaProgress, setCriteriaProgress] = useState([
    { id: 'c1', label: 'Pain <= 2/10 during resting activities for 7 consecutive days', completed: true },
    { id: 'c2', label: 'Pain-free active shoulder flexion to 90 degrees', completed: true },
    { id: 'c3', label: 'Isometric external rotation tolerance at neutral (3 x 20s)', completed: false },
  ]);

  const [returnStages] = useState([
    {
      id: 'stage-1',
      position: 1,
      name: 'Landmine Incline Press (Neutral Grip)',
      confirmed_at: '2026-10-20T10:00:00Z',
      criteria: ['Full active range', 'Zero pain after 24 hours'],
    },
    {
      id: 'stage-2',
      position: 2,
      name: 'Seated Dumbbell Overhead Press (Light Load, Scaption Plane)',
      confirmed_at: null,
      criteria: ['Pain <= 2/10', 'Equal bilateral velocity'],
    },
    {
      id: 'stage-3',
      position: 3,
      name: 'Standing Barbell Overhead Press',
      confirmed_at: null,
      criteria: ['Symptom free for 2 consecutive weeks'],
    },
  ]);

  const [symptomEvents] = useState([
    {
      id: 'sym-1',
      type: 'rehab_log',
      date: '2026-10-26',
      title: 'Daily Rehab Session',
      painBefore: 3,
      painAfter: 2,
      details: 'Band Pull-Aparts, Scapular Wall Slides, Iso ER',
    },
    {
      id: 'sym-2',
      type: 'flare_up',
      date: '2026-10-24',
      title: 'Acute Flare-up Triggered',
      painBefore: 6,
      triggers: ['High work stress', 'Loaded barbell bench overshoot'],
      details: 'Volume halved for 48 hours; applied ice & sparing posture',
    },
    {
      id: 'sym-3',
      type: 'pain_event',
      date: '2026-10-22',
      title: 'Workout Pain Button Pressed',
      painBefore: 5,
      details: 'Incline bench press triggered sharp anterior shoulder sensation',
    },
  ]);

  const handleLogSet = (newSet) => {
    setLoggedSets((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        setNumber: prev.length + 1,
        ...newSet,
      },
    ]);
  };

  const handleSendCoachMessage = (text) => {
    const userMsg = { id: String(Date.now()), role: 'user', content: text };
    setCoachMessages((prev) => [...prev, userMsg]);

    setTimeout(() => {
      setCoachMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: `Noted regarding "${text}". Per active rules for Right Shoulder (Phase 1: Protect & Sparing), overhead pressing is substituted with Landmine Neutral Press. Your last 3 sessions show stable pain tolerance (2/10).`,
          explanation: {
            sourcesUsed: ['injuries', 'rehab_logs', 'sessions'],
            rulesCited: ['R-SHOULDER-01: Overhead press modification'],
            decision: 'Reviewed protocol substitution applied',
          },
        },
      ]);
    }, 700);
  };

  const handleAdvancePhase = () => {
    setRehabPlan((prev) => ({
      ...prev,
      state: 'phase_2',
      currentPhase: {
        id: 'phase-2',
        position: 2,
        name: 'Mobilise & Early Loading',
        goals: ['Restore full overhead active range', 'Progress rotator cuff strength in scaption plane'],
        frequency: '5 days/week (15 min)',
        stopThreshold: { maxPain: 4, rule: 'Stop if pain exceeds 4/10 or sharp impingement returns' },
      },
    }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-teal-500 selection:text-white">
      {/* Top App Header */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-teal-500/20 text-slate-950 font-black text-xl">
            FH
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-extrabold text-lg tracking-tight text-white">Fitness Hub</h1>
              <span className="hidden sm:inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
                PWA Active
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Injury-Aware Training & Reviewed Physio Rehab</p>
          </div>
        </div>

        {/* Header Action Badges & Emergency Buttons */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* Pain Button */}
          <PainButtonModal
            onEmergencyPause={() => console.log('Workout paused for pain triage')}
            onSubmitReport={(report) => console.log('Safety report logged:', report)}
          />

          {/* AI Coach Trigger */}
          <button
            onClick={() => setIsCoachOpen(true)}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 hover:text-indigo-200 transition text-sm font-medium shadow-sm"
          >
            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></span>
            <span>AI Coach</span>
          </button>
        </div>
      </header>

      {/* Primary Navigation Tabs */}
      <nav className="border-b border-slate-800 bg-slate-900/60 px-4 lg:px-8 flex space-x-2 overflow-x-auto scrollbar-none">
        {[
          { id: 'workout', label: 'Workout & Logger', icon: '🏋️' },
          { id: 'rehab', label: 'Physio Rehab & Injuries', icon: '🩹' },
          { id: 'progress', label: 'Progress & Mindset', icon: '📈' },
          { id: 'account', label: 'Settings & Privacy', icon: '🔒' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center space-x-2 py-3 px-4 text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === tab.id
                ? 'border-teal-400 text-teal-400 bg-teal-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
        {/* TAB 1: WORKOUT & FAST LOGGER */}
        {activeTab === 'workout' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-slate-900 to-slate-800/80 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-teal-400 mb-1">
                  <span className="w-2 h-2 rounded-full bg-teal-400"></span>
                  <span>Active Session (Offline Capable)</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white">Incline Dumbbell Bench Press</h2>
                <p className="text-sm text-slate-400">Target: 3-4 Sets × 8-10 Reps @ RPE 7-8 • Modified for Right Shoulder</p>
              </div>
              <div className="flex items-center space-x-3">
                <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                  ✓ Injury Rules Verified
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Fast Logger */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-base font-semibold text-slate-200 mb-4">Fast Set Entry (&lt; 8 seconds)</h3>
                  <FastSetLogger
                    exerciseName="Incline Dumbbell Bench Press"
                    previousSet={loggedSets[loggedSets.length - 1]}
                    onLogSet={handleLogSet}
                  />
                </div>

                {/* Logged Sets Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-base font-semibold text-slate-200 mb-3">Logged Sets This Session</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="text-xs uppercase bg-slate-800/50 text-slate-400">
                        <tr>
                          <th className="px-3 py-2 rounded-l-lg">Set</th>
                          <th className="px-3 py-2">Weight (kg)</th>
                          <th className="px-3 py-2">Reps</th>
                          <th className="px-3 py-2">RPE</th>
                          <th className="px-3 py-2 rounded-r-lg">Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {loggedSets.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-800/30">
                            <td className="px-3 py-2.5 font-bold text-slate-200">{s.setNumber}</td>
                            <td className="px-3 py-2.5 font-semibold text-teal-400">{s.weightKg} kg</td>
                            <td className="px-3 py-2.5">{s.reps}</td>
                            <td className="px-3 py-2.5 text-slate-400">{s.rpe ?? '-'}</td>
                            <td className="px-3 py-2.5">
                              {s.isWarmup ? (
                                <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-400">Warmup</span>
                              ) : (
                                <span className="text-xs px-2 py-0.5 rounded bg-teal-500/10 text-teal-400">Working</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Side Tools: Rest Timer & Plate Calculator */}
              <div className="space-y-6">
                <RestTimer initialSeconds={90} />
                <PlateCalculator initialWeight={100} />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PHYSIO REHAB & INJURIES */}
        {activeTab === 'rehab' && (
          <div className="space-y-6">
            {/* Active Injury Banner */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                    Active Injury
                  </span>
                  <span className="text-xs text-slate-400">Logged Aug 2026</span>
                </div>
                <h2 className="text-xl font-bold text-white">Right Shoulder Impingement / Rotator Cuff</h2>
                <p className="text-sm text-slate-400">Severity: 4/10 • Clinician Confirmed • Envelope Encrypted</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setIsFlareUpOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-sm font-semibold transition"
                >
                  ⚡ One-Tap Flare-Up
                </button>
                <button
                  onClick={() => setIsClinicianProtocolOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold transition"
                >
                  📝 Clinician Protocol
                </button>
                <button
                  onClick={() => setIsRehabLoggerOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold shadow-lg shadow-teal-500/20 transition"
                >
                  + Log Daily Rehab
                </button>
              </div>
            </div>

            {/* Phased Rehab State Machine Card */}
            <RehabPlanCard
              plan={rehabPlan}
              protocol={rehabProtocol}
              criteriaProgress={criteriaProgress}
              onOpenLogger={() => setIsRehabLoggerOpen(true)}
              onAdvancePhase={handleAdvancePhase}
              onOpenFlareUp={() => setIsFlareUpOpen(true)}
            />

            {/* Return-to-Training Ladder & Symptom Trend Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ReturnLadderCard
                planId="plan-101"
                stages={returnStages}
                onConfirmStage={(id) => console.log('Confirmed return stage:', id)}
              />
              <SymptomTrendTimeline
                events={symptomEvents}
                mindsetMode={mindsetMode}
              />
            </div>
          </div>
        )}

        {/* TAB 3: PROGRESS & MINDSET */}
        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white">Progress & Recovery Trends</h2>
                <p className="text-sm text-slate-400">Objective 7-day average metrics without physique judgment</p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setMindsetMode(!mindsetMode)}
                  className={`px-3 py-1.5 rounded-xl border text-sm font-medium transition ${
                    mindsetMode
                      ? 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mindsetMode ? '✓ Mindset Mode (Numbers Hidden)' : 'Mindset Mode Off'}
                </button>
                <button
                  onClick={() => setIsWeeklyCheckInOpen(true)}
                  className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm shadow transition"
                >
                  Weekly Check-In
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1">
                <ReadinessWidget
                  onSave={async (r) => {
                    console.log('Saved readiness:', r);
                    return { recommendation: 'train_as_planned', reason: 'High energy and low soreness reported' };
                  }}
                />
              </div>

              <div className="lg:col-span-2">
                <ProgressSummaryCard
                  mindsetMode={mindsetMode}
                  onToggleMindsetMode={() => setMindsetMode(!mindsetMode)}
                  summary={{
                    dataSufficient: true,
                    weightAvg7d: [78.2, 78.1, 78.0, 77.9],
                    measurements: { waist: 82, chest: 104 },
                    consistency: { consistencyScore: 92, sessionsCompleted: 4 },
                    painTrend: [4, 3, 3, 2],
                    statements: [
                      'Consistency score is 92% over the last 14 days.',
                      'Right shoulder pain trend improved from 4/10 to 2/10 during warmups.',
                      'All workout loads adhered to Phase 1 rotation limits.',
                    ],
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SETTINGS & PRIVACY */}
        {activeTab === 'account' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-white">Privacy, Security & Data Ownership</h2>
              <p className="text-sm text-slate-400">Zero data retention lock-in • 100% self-service export & deletion</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-200">Workout CSV Import</h3>
                <p className="text-xs text-slate-400">Import workout history from Strong, Hevy, or custom CSV templates.</p>
              </div>
              <button
                onClick={() => setIsCsvImportOpen(true)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm font-semibold transition"
              >
                Import CSV
              </button>
            </div>

            <div className="bg-red-950/20 border border-red-500/20 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-red-300">Account Deletion & Crypto-Shredding</h3>
                <p className="text-xs text-slate-400">Hard purge of all user keys, photos, injuries, and encrypted records.</p>
              </div>
              <button
                onClick={() => setIsAccountDeleteOpen(true)}
                className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-sm font-semibold transition"
              >
                Delete Account
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Floating / Slide-Over AI Coach Drawer */}
      <CoachChatDrawer
        isOpen={isCoachOpen}
        onClose={() => setIsCoachOpen(false)}
        messages={coachMessages}
        onSendMessage={handleSendCoachMessage}
        onOpenContextModal={() => setIsContextModalOpen(true)}
        dailyQuota={{ messages: coachMessages.length, limit: 30 }}
      />

      {/* Coach Context & Privacy Transparency Modal */}
      <CoachContextModal
        isOpen={isContextModalOpen}
        onClose={() => setIsContextModalOpen(false)}
        onUpdateContext={async (cfg) => console.log('Updated coach consent context:', cfg)}
      />

      {/* Flare-Up Modal */}
      <FlareUpModal
        isOpen={isFlareUpOpen}
        onClose={() => setIsFlareUpOpen(false)}
        onConfirmFlareUp={async (data) => {
          console.log('Flare up triage confirmed:', data);
          setIsFlareUpOpen(false);
        }}
      />

      {/* Clinician Protocol Modal */}
      <ClinicianProtocolModal
        isOpen={isClinicianProtocolOpen}
        onClose={() => setIsClinicianProtocolOpen(false)}
        onSaveProtocol={async (p) => {
          console.log('Saved clinician protocol:', p);
          setIsClinicianProtocolOpen(false);
        }}
      />

      {/* Rehab Logger Modal */}
      <RehabLoggerModal
        isOpen={isRehabLoggerOpen}
        onClose={() => setIsRehabLoggerOpen(false)}
        phase={rehabPlan.currentPhase}
        onSaveLog={async (l) => {
          console.log('Saved daily rehab log:', l);
          setIsRehabLoggerOpen(false);
        }}
      />

      {/* Weekly Check-In Modal */}
      <WeeklyCheckInModal
        isOpen={isWeeklyCheckInOpen}
        onClose={() => setIsWeeklyCheckInOpen(false)}
        onSave={async (c) => {
          console.log('Saved weekly check-in:', c);
          setIsWeeklyCheckInOpen(false);
        }}
      />

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isCsvImportOpen}
        onClose={() => setIsCsvImportOpen(false)}
      />

      {/* Account Deletion Modal */}
      <AccountDeletionModal
        isOpen={isAccountDeleteOpen}
        onClose={() => setIsAccountDeleteOpen(false)}
      />
    </div>
  );
}
