import React, { useState } from 'react';
import { RouterProvider, useRouter } from './router/Router.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';

// Layout & Onboarding
import AppShell from './components/layout/AppShell.jsx';
import OnboardingWizard from './components/onboarding/OnboardingWizard.jsx';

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

// Private Pages (PRD Section 3)
import TodayPage from './pages/TodayPage.jsx';
import WorkoutsPage from './pages/WorkoutsPage.jsx';
import ExerciseLibraryPage from './pages/ExerciseLibraryPage.jsx';
import InjuriesPage from './pages/InjuriesPage.jsx';
import RehabPage from './pages/RehabPage.jsx';
import CoachPage from './pages/CoachPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

// Public Marketing & Auth Pages (PRD Section 3)
import LoginPage from './pages/LoginPage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import PublicContentPage from './pages/PublicContentPage.jsx';

// Shared Modals
import CoachChatDrawer from './components/coach/CoachChatDrawer.jsx';
import CoachContextModal from './components/coach/CoachContextModal.jsx';
import FlareUpModal from './components/rehab/FlareUpModal.jsx';
import ClinicianProtocolModal from './components/rehab/ClinicianProtocolModal.jsx';
import RehabLoggerModal from './components/rehab/RehabLoggerModal.jsx';
import { WeeklyCheckInModal } from './components/WeeklyCheckInModal.jsx';
import AccountDeletionModal from './components/AccountDeletionModal.jsx';
import CsvImportModal from './components/CsvImportModal.jsx';

function AppContent() {
  const { currentPath, navigate } = useRouter();
  const { isAuthenticated, isOnboarded, user, updateInjuries } = useAuth();

  // Modals state
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [isContextModalOpen, setIsContextModalOpen] = useState(false);
  const [isFlareUpOpen, setIsFlareUpOpen] = useState(false);
  const [isClinicianProtocolOpen, setIsClinicianProtocolOpen] = useState(false);
  const [isRehabLoggerOpen, setIsRehabLoggerOpen] = useState(false);
  const [isWeeklyCheckInOpen, setIsWeeklyCheckInOpen] = useState(false);
  const [isAccountDeleteOpen, setIsAccountDeleteOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);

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

  const handleSendCoachMessage = (text) => {
    const userMsg = { id: String(Date.now()), role: 'user', content: text };
    setCoachMessages((prev) => [...prev, userMsg]);

    setTimeout(() => {
      setCoachMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: `Logged regarding "${text}". Per active rules for Right Knee (Phase 2: Rebuild), walking lunges are modified to low-box step-downs. Glute work remains safe.`,
          explanation: {
            sourcesUsed: ['injuries', 'rehab_logs', 'sessions'],
            rulesCited: ['R-KNEE-01: Loaded knee flexion -> modify'],
            decision: 'Reviewed protocol substitution applied',
          },
        },
      ]);
    }, 600);
  };

  // Route Guard: Onboarding check
  if (isAuthenticated && !isOnboarded) {
    return <OnboardingWizard />;
  }

  // 1. PUBLIC MARKETING & AUTH ROUTES
  if (currentPath === '/login') {
    return <LoginPage />;
  }

  if (currentPath === '/signup') {
    return <SignupPage />;
  }

  if (currentPath === '/features') {
    return <PublicContentPage pageType="features" />;
  }

  if (currentPath === '/how-it-works') {
    return <PublicContentPage pageType="features" />;
  }

  if (currentPath === '/safety') {
    return <PublicContentPage pageType="safety" />;
  }

  if (currentPath === '/privacy') {
    return <PublicContentPage pageType="privacy" />;
  }

  if (currentPath === '/terms') {
    return <PublicContentPage pageType="terms" />;
  }

  // 2. ROOT / LANDING PAGE (Pages 1-4)
  if (currentPath === '/' && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] text-stone-900 flex flex-col font-sans selection:bg-[#D95338] selection:text-white">
        <Navbar
          isAppView={false}
          onToggleView={() => navigate('/today')}
          onOpenApp={() => navigate('/login')}
        />

        <main className="flex-1">
          <HeroSection
            onStartInjury={() => navigate('/login')}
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
          <SafetyPrivacySection onStartApp={() => navigate('/signup')} />
          <Footer onOpenAccountDelete={() => navigate('/login')} />
        </main>
      </div>
    );
  }

  // 3. PRIVATE SIGNED-IN APP (Pages 5 + All PRD Dashboard sections)
  // Protected Route fallback: if guest visits private path, render with demo fallback
  return (
    <AppShell
      pageTitle={
        currentPath === '/workouts'
          ? 'Workouts & Builder'
          : currentPath === '/exercises'
          ? 'Exercise Library'
          : currentPath === '/injuries'
          ? 'Injury Profile'
          : currentPath === '/rehab'
          ? 'Physio Rehab & Mobility'
          : currentPath === '/coach'
          ? 'AI Coach'
          : currentPath === '/progress' || currentPath === '/check-ins'
          ? 'Progress & Recovery Trends'
          : currentPath === '/settings'
          ? 'Settings & Data Ownership'
          : 'Today Dashboard'
      }
    >
      {/* Route matching */}
      {(currentPath === '/today' || currentPath === '/app' || currentPath === '/') && (
        <TodayPage
          onOpenFlareUp={() => setIsFlareUpOpen(true)}
          onOpenRehabLogger={() => setIsRehabLoggerOpen(true)}
          onUpdateInjury={() => setIsFlareUpOpen(true)}
        />
      )}

      {currentPath === '/workouts' && <WorkoutsPage />}

      {currentPath === '/programs' && <WorkoutsPage />}

      {currentPath === '/exercises' && <ExerciseLibraryPage />}

      {currentPath === '/injuries' && (
        <InjuriesPage onOpenNewInjuryModal={() => setIsFlareUpOpen(true)} />
      )}

      {currentPath === '/rehab' && (
        <RehabPage
          onOpenFlareUp={() => setIsFlareUpOpen(true)}
          onOpenClinicianProtocol={() => setIsClinicianProtocolOpen(true)}
          onOpenRehabLogger={() => setIsRehabLoggerOpen(true)}
        />
      )}

      {currentPath === '/coach' && (
        <CoachPage
          onOpenChatDrawer={() => setIsCoachOpen(true)}
          onOpenContextModal={() => setIsContextModalOpen(true)}
        />
      )}

      {(currentPath === '/progress' || currentPath === '/check-ins') && (
        <ProgressPage onOpenWeeklyCheckIn={() => setIsWeeklyCheckInOpen(true)} />
      )}

      {currentPath === '/settings' && (
        <SettingsPage
          onOpenCsvImport={() => setIsCsvImportOpen(true)}
          onOpenAccountDelete={() => setIsAccountDeleteOpen(true)}
        />
      )}

      {/* Shared Modals Across All Views */}
      <CoachChatDrawer
        isOpen={isCoachOpen}
        onClose={() => setIsCoachOpen(false)}
        messages={coachMessages}
        onSendMessage={handleSendCoachMessage}
        onOpenContextModal={() => setIsContextModalOpen(true)}
        dailyQuota={{ messages: coachMessages.length, limit: 30 }}
      />

      <CoachContextModal
        isOpen={isContextModalOpen}
        onClose={() => setIsContextModalOpen(false)}
        onUpdateContext={async (c) => console.log('Updated coach context:', c)}
      />

      <FlareUpModal
        isOpen={isFlareUpOpen}
        onClose={() => setIsFlareUpOpen(false)}
        onConfirmFlareUp={async (data) => {
          console.log('Flare up triage confirmed:', data);
          setIsFlareUpOpen(false);
        }}
      />

      <ClinicianProtocolModal
        isOpen={isClinicianProtocolOpen}
        onClose={() => setIsClinicianProtocolOpen(false)}
        onSaveProtocol={async (p) => {
          console.log('Saved clinician protocol:', p);
          setIsClinicianProtocolOpen(false);
        }}
      />

      <RehabLoggerModal
        isOpen={isRehabLoggerOpen}
        onClose={() => setIsRehabLoggerOpen(false)}
        phase={{
          name: 'Rebuild',
          goals: ['Wake the muscles up', 'Light, slow, controlled loading'],
          frequency: 'Daily (10-15 min)',
          stopThreshold: { maxPain: 3 },
        }}
        onSaveLog={async (l) => {
          console.log('Saved daily rehab log:', l);
          setIsRehabLoggerOpen(false);
        }}
      />

      <WeeklyCheckInModal
        isOpen={isWeeklyCheckInOpen}
        onClose={() => setIsWeeklyCheckInOpen(false)}
        onSave={async (c) => {
          console.log('Saved weekly check-in:', c);
          setIsWeeklyCheckInOpen(false);
        }}
      />

      <AccountDeletionModal
        isOpen={isAccountDeleteOpen}
        onClose={() => setIsAccountDeleteOpen(false)}
      />

      <CsvImportModal
        isOpen={isCsvImportOpen}
        onClose={() => setIsCsvImportOpen(false)}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </RouterProvider>
  );
}
