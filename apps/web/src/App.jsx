import React, { useState } from 'react';

// Landing Sections (Pages 1-4)
import Navbar from './components/landing/Navbar.jsx';
import HeroSection from './components/landing/HeroSection.jsx';
import MarqueeStrip from './components/landing/MarqueeStrip.jsx';
import HowItWorks from './components/landing/HowItWorks.jsx';
import SkipEngineInteractive from './components/landing/SkipEngineInteractive.jsx';
import PhysioRehabSection from './components/landing/PhysioRehabSection.jsx';
import AiCoachSection from './components/landing/AiCoachSection.jsx';
import WeeklyCheckinSection from './components/landing/WeeklyCheckinSection.jsx';
import SafetyPrivacySection from './components/landing/SafetyPrivacySection.jsx';
import Footer from './components/landing/Footer.jsx';

// Live App Sections (Page 5)
import TodayWorkoutView from './components/app/TodayWorkoutView.jsx';
import RehabPlanCard from './components/rehab/RehabPlanCard.jsx';
import ReturnLadderCard from './components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from './components/rehab/SymptomTrendTimeline.jsx';
import { ReadinessWidget } from './components/ReadinessWidget.jsx';
import { ProgressSummaryCard } from './components/ProgressSummaryCard.jsx';
import ReminderSettingsCard from './components/ReminderSettingsCard.jsx';
import DataExportCard from './components/DataExportCard.jsx';

// Modals & Drawers
import { PainButtonModal } from './components/PainButtonModal.jsx';
import CoachChatDrawer from './components/coach/CoachChatDrawer.jsx';
import CoachContextModal from './components/coach/CoachContextModal.jsx';
import FlareUpModal from './components/rehab/FlareUpModal.jsx';
import ClinicianProtocolModal from './components/rehab/ClinicianProtocolModal.jsx';
import RehabLoggerModal from './components/rehab/RehabLoggerModal.jsx';
import { WeeklyCheckInModal } from './components/WeeklyCheckInModal.jsx';
import AccountDeletionModal from './components/AccountDeletionModal.jsx';
import CsvImportModal from './components/CsvImportModal.jsx';

export default function App() {
  // Navigation & View Mode
  const [isAppView, setIsAppView] = useState(false);
  const [appTab, setAppTab] = useState('today'); // 'today' | 'plans' | 'rehab' | 'coach' | 'checkin'

  // Modal Open States
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [isContextModalOpen, setIsContextModalOpen] = useState(false);
  const [isFlareUpOpen, setIsFlareUpOpen] = useState(false);
  const [isClinicianProtocolOpen, setIsClinicianProtocolOpen] = useState(false);
  const [isRehabLoggerOpen, setIsRehabLoggerOpen] = useState(false);
  const [isWeeklyCheckInOpen, setIsWeeklyCheckInOpen] = useState(false);
  const [isAccountDeleteOpen, setIsAccountDeleteOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [mindsetMode, setMindsetMode] = useState(false);

  // Demo Coach Messages
  const [coachMessages, setCoachMessages] = useState([
    {
      id: 'm1',
      role: 'assistant',
      content: 'Welcome to Fitness Hub Coach! I operate strictly within validated rules and human-reviewed protocols. How can I assist your injury-aware training today?',
      explanation: {
        sourcesUsed: ['injuries', 'active_rehab'],
        rulesCited: ['R-KNEE-01: Loaded knee flexion -> modify'],
        decision: 'Protected knee loading active',
      },
    },
  ]);

  // Demo Rehab Plan
  const [rehabPlan, setRehabPlan] = useState({
    id: 'plan-knee-1',
    state: 'phase_2',
    currentPhase: {
      id: 'phase-2',
      position: 2,
      name: 'Rebuild',
      goals: ['Wake the muscles up', 'Light, slow, controlled movements', 'Restore pain-free knee flexion'],
      frequency: 'Daily (10-15 min)',
      stopThreshold: { maxPain: 3, rule: 'Stop immediately if sharp anterior knee pain exceeds 3/10' },
    },
  });

  const [rehabProtocol] = useState({
    id: 'proto-knee-1',
    title: 'Patellar Tendon Loading & Motor Control Progression',
    area: 'knee_r',
    reviewer: {
      name: 'Dr. Vikram Joshi, MPT (Musculoskeletal)',
      registrationNo: 'PT-MH-2018-0442',
    },
  });

  const [criteriaProgress] = useState([
    { id: 'c1', label: 'Pain <= 2/10 during resting activities for 7 consecutive days', completed: true },
    { id: 'c2', label: 'Pain-free active knee extension through full range', completed: true },
    { id: 'c3', label: 'Single leg wall sit tolerance (3 x 30s)', completed: false },
  ]);

  const [returnStages] = useState([
    {
      id: 's1',
      position: 1,
      name: 'Box Squat to 90 degrees',
      confirmed_at: '2026-10-22T08:00:00Z',
      criteria: ['Full controlled descent', 'Zero pain after 24 hours'],
    },
    {
      id: 's2',
      position: 2,
      name: 'Full Depth Back Squat (Light Load)',
      confirmed_at: null,
      criteria: ['Equal bilateral velocity', 'Pain <= 2/10'],
    },
    {
      id: 's3',
      position: 3,
      name: 'Walking Lunges with Bodyweight',
      confirmed_at: null,
      criteria: ['Symptom-free for 2 consecutive weeks'],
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
      details: 'Wall sits, terminal knee extensions, Spanish squats',
    },
    {
      id: 'sym-2',
      type: 'flare_up',
      date: '2026-10-24',
      title: 'Acute Flare-up Triggered',
      painBefore: 5,
      triggers: ['Loaded knee flexion overshoot', 'Poor sleep'],
      details: 'Volume halved for 48 hours; held conservative Phase 1 holds',
    },
  ]);

  const handleSendCoachMessage = (text) => {
    const userMsg = { id: String(Date.now()), role: 'user', content: text };
    setCoachMessages((prev) => [...prev, userMsg]);

    setTimeout(() => {
      setCoachMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: `Logged it. I swapped today’s lunges for step-downs on a low box and kept your glute work. Your Phase 2 rehab block stays at the same dose.`,
          explanation: {
            sourcesUsed: ['injuries', 'rehab_logs', 'sessions'],
            rulesCited: ['R-KNEE-01: loaded knee flexion -> modify'],
            decision: 'Reviewed protocol substitution applied',
          },
        },
      ]);
    }, 600);
  };

  const handleAdvancePhase = () => {
    setRehabPlan((prev) => ({
      ...prev,
      state: 'phase_3',
      currentPhase: {
        id: 'phase-3',
        position: 3,
        name: 'Load',
        goals: ['Add weight and range in steps', 'Eccentric decline squats'],
        frequency: '4 days/week (15 min)',
        stopThreshold: { maxPain: 4, rule: 'Stop if pain bites or exceeds 4/10' },
      },
    }));
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-stone-900 flex flex-col font-sans selection:bg-[#D95338] selection:text-white">
      {/* Top Navbar */}
      <Navbar
        isAppView={isAppView}
        onToggleView={() => setIsAppView(!isAppView)}
        onOpenApp={() => setIsAppView(true)}
      />

      {/* VIEW MODE 1: LANDING & SPEC TOUR (Pages 1-4) */}
      {!isAppView && (
        <main className="flex-1">
          <HeroSection
            onStartInjury={() => setIsAppView(true)}
            onSeeSkipping={() => {
              const el = document.getElementById('skip-engine');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <MarqueeStrip />

          <HowItWorks />

          <SkipEngineInteractive />

          <PhysioRehabSection onOpenRehabModal={() => setIsRehabLoggerOpen(true)} />

          <AiCoachSection onOpenCoachDrawer={() => setIsCoachOpen(true)} />

          <WeeklyCheckinSection onOpenCheckInModal={() => setIsWeeklyCheckInOpen(true)} />

          <SafetyPrivacySection onStartApp={() => setIsAppView(true)} />

          <Footer onOpenAccountDelete={() => setIsAccountDeleteOpen(true)} />
        </main>
      )}

      {/* VIEW MODE 2: INTERACTIVE LIVE PWA (Page 5) */}
      {isAppView && (
        <div className="flex-1 flex flex-col">
          {/* Sub-header banner showing View mode indicator */}
          <div className="bg-stone-900 text-stone-300 text-xs px-4 py-2 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span className="font-semibold text-white">Live PWA Demo Mode</span>
              <span className="text-stone-400 hidden sm:inline">• Pure Rules & PostgreSQL RLS Connected</span>
            </div>
            <button
              onClick={() => setIsAppView(false)}
              className="text-stone-300 hover:text-white underline text-[11px]"
            >
              Back to Landing Page
            </button>
          </div>

          <div className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8">
            {/* TAB: TODAY (Page 5 layout) */}
            {appTab === 'today' && (
              <TodayWorkoutView
                onOpenPainModal={() => {
                  const btn = document.getElementById('pain-button-trigger');
                  if (btn) btn.click();
                }}
                onOpenFlareUpModal={() => setIsFlareUpOpen(true)}
                onOpenRehabLogger={() => setIsRehabLoggerOpen(true)}
                onUpdateInjury={() => setIsFlareUpOpen(true)}
              />
            )}

            {/* TAB: PLANS */}
            {appTab === 'plans' && (
              <div className="space-y-6 max-w-2xl mx-auto pb-24">
                <div>
                  <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
                    Programs & Builder
                  </div>
                  <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
                    Injury-Aware Workout Plans
                  </h2>
                  <p className="text-sm text-stone-600 mt-1">
                    Every exercise dynamically classified against your active Right Knee injury.
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-stone-100">
                    <div>
                      <h3 className="font-bold text-stone-900">Lower Body Hypertrophy (Week 3)</h3>
                      <p className="text-xs text-stone-500">42 minutes • 5 exercises • 1 prehab block</p>
                    </div>
                    <span className="badge-allow">Verified Safe</span>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed">
                    All exercises respect rule <strong>R-KNEE-01</strong>. Unsafe loaded knee flexion (lunges)
                    has been replaced by low-box step-downs and Romanian deadlifts.
                  </p>

                  <button
                    onClick={() => setAppTab('today')}
                    className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
                  >
                    Start Today's Workout →
                  </button>
                </div>
              </div>
            )}

            {/* TAB: REHAB */}
            {appTab === 'rehab' && (
              <div className="space-y-6 max-w-2xl mx-auto pb-28">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
                      Physio Engine
                    </div>
                    <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
                      Rehab & Return Ladder
                    </h2>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsFlareUpOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition"
                    >
                      ⚡ Triage Flare-up
                    </button>
                    <button
                      onClick={() => setIsClinicianProtocolOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 text-xs font-bold transition"
                    >
                      📝 Clinician Mode
                    </button>
                  </div>
                </div>

                <RehabPlanCard
                  plan={rehabPlan}
                  protocol={rehabProtocol}
                  criteriaProgress={criteriaProgress}
                  onOpenLogger={() => setIsRehabLoggerOpen(true)}
                  onAdvancePhase={handleAdvancePhase}
                  onOpenFlareUp={() => setIsFlareUpOpen(true)}
                />

                <ReturnLadderCard
                  planId="plan-knee-1"
                  stages={returnStages}
                  onConfirmStage={(id) => console.log('Confirmed return stage:', id)}
                />

                <SymptomTrendTimeline
                  events={symptomEvents}
                  mindsetMode={mindsetMode}
                />
              </div>
            )}

            {/* TAB: COACH */}
            {appTab === 'coach' && (
              <div className="space-y-6 max-w-2xl mx-auto pb-28">
                <div>
                  <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
                    AI Coach
                  </div>
                  <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
                    An AI That Shows Its Homework
                  </h2>
                  <p className="text-sm text-stone-600 mt-1">
                    Operates only inside validated rules. Never invents clinical rehab or diagnoses.
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                      <span className="font-bold text-sm text-stone-900">Coach Assistant Active</span>
                    </div>
                    <button
                      onClick={() => setIsContextModalOpen(true)}
                      className="text-xs text-stone-500 hover:text-stone-900 underline"
                    >
                      Context & Privacy
                    </button>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed">
                    Have a question about your workout, knee recovery, or exercise substitutions?
                    Tap below to open your secure AI conversation.
                  </p>

                  <button
                    onClick={() => setIsCoachOpen(true)}
                    className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
                  >
                    Open AI Coach Drawer →
                  </button>
                </div>
              </div>
            )}

            {/* TAB: CHECK-IN */}
            {appTab === 'checkin' && (
              <div className="space-y-6 max-w-2xl mx-auto pb-28">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono font-bold tracking-widest text-stone-500 uppercase mb-1">
                      Progress & Mindset
                    </div>
                    <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
                      Weekly Check-In & Trends
                    </h2>
                  </div>
                  <button
                    onClick={() => setMindsetMode(!mindsetMode)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition border ${
                      mindsetMode
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-stone-100 border-stone-300 text-stone-600'
                    }`}
                  >
                    {mindsetMode ? 'Mindset Mode: ON' : 'Mindset Mode: OFF'}
                  </button>
                </div>

                <ReadinessWidget
                  onSave={async (r) => {
                    console.log('Saved readiness:', r);
                    return { recommendation: 'train_as_planned', reason: 'High energy and low soreness reported' };
                  }}
                />

                <ProgressSummaryCard
                  mindsetMode={mindsetMode}
                  onToggleMindsetMode={() => setMindsetMode(!mindsetMode)}
                  summary={{
                    dataSufficient: true,
                    weightAvg7d: [72.4, 72.3, 72.3, 72.2],
                    measurements: { waist: 81 },
                    consistency: { consistencyScore: 94, sessionsCompleted: 4 },
                    painTrend: [4, 3, 3, 2],
                    statements: [
                      'Consistency score is 94% over the last 14 days.',
                      'Right knee pain trend improved from 4/10 to 2/10.',
                      'All workout loads adhered to Phase 2 limits.',
                    ],
                  }}
                />

                <button
                  onClick={() => setIsWeeklyCheckInOpen(true)}
                  className="w-full py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm transition shadow-md"
                >
                  Log Weekly Check-In (Weight, Pain, Photos)
                </button>
              </div>
            )}
          </div>

          {/* Page 5 Dark Bottom Navigation Bar */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-stone-950 text-white border-t border-stone-800 px-4 py-2 sm:py-3 shadow-2xl">
            <div className="max-w-md mx-auto flex items-center justify-around text-[11px] font-mono font-bold tracking-wider uppercase">
              {[
                { id: 'today', label: 'TODAY' },
                { id: 'plans', label: 'PLANS' },
                { id: 'rehab', label: 'REHAB' },
                { id: 'coach', label: 'COACH' },
                { id: 'checkin', label: 'CHECK-IN' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setAppTab(tab.id)}
                  className={`py-2 px-3 rounded-xl transition ${
                    appTab === tab.id
                      ? 'text-[#D95338] bg-stone-900 font-extrabold'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}

      {/* Hidden PainButtonModal instance for floating trigger */}
      <div className="hidden">
        <PainButtonModal
          onEmergencyPause={() => console.log('Emergency pain paused workout')}
          onSubmitReport={(r) => console.log('Safety report:', r)}
        />
      </div>

      {/* AI Coach Slide-Over Drawer */}
      <CoachChatDrawer
        isOpen={isCoachOpen}
        onClose={() => setIsCoachOpen(false)}
        messages={coachMessages}
        onSendMessage={handleSendCoachMessage}
        onOpenContextModal={() => setIsContextModalOpen(true)}
        dailyQuota={{ messages: coachMessages.length, limit: 30 }}
      />

      {/* Coach Context Transparency Modal */}
      <CoachContextModal
        isOpen={isContextModalOpen}
        onClose={() => setIsContextModalOpen(false)}
        onUpdateContext={async (c) => console.log('Updated coach context:', c)}
      />

      {/* Flare-Up Triage Modal */}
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

      {/* Account Deletion Modal */}
      <AccountDeletionModal
        isOpen={isAccountDeleteOpen}
        onClose={() => setIsAccountDeleteOpen(false)}
      />

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isCsvImportOpen}
        onClose={() => setIsCsvImportOpen(false)}
      />
    </div>
  );
}
