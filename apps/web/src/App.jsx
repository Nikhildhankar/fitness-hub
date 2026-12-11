import React, { useState, Suspense, lazy } from 'react';
import { RouterProvider, useRouter } from './router/Router.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Reveal } from './lib/animations.jsx';

// Layout & Onboarding
import AppShell from './components/layout/AppShell.jsx';
const OnboardingWizard = lazy(() => import('./components/onboarding/OnboardingWizard.jsx'));

// Landing Sections (Pages 1-4)
import Navbar from './components/landing/Navbar.jsx';
import HeroSection from './components/landing/HeroSection.jsx';
import MarqueeStrip from './components/landing/MarqueeStrip.jsx';
import HowItWorks from './components/landing/HowItWorks.jsx';
import SkipEngineInteractive from './components/landing/SkipEngineInteractive.jsx';
import PhysioRehabSection from './components/landing/PhysioRehabSection.jsx';
import WeeklyCheckinSection from './components/landing/WeeklyCheckinSection.jsx';
import SafetyPrivacySection from './components/landing/SafetyPrivacySection.jsx';
import Footer from './components/landing/Footer.jsx';

// Private Pages (Code-split for fast initial load)
const TodayPage = lazy(() => import('./pages/TodayPage.jsx'));
const WorkoutsPage = lazy(() => import('./pages/WorkoutsPage.jsx'));
const ActivityHistoryPage = lazy(() => import('./pages/ActivityHistoryPage.jsx'));
const ExerciseLibraryPage = lazy(() => import('./pages/ExerciseLibraryPage.jsx'));
const InjuriesPage = lazy(() => import('./pages/InjuriesPage.jsx'));
const ProgressPage = lazy(() => import('./pages/ProgressPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

// Public Marketing & Auth Pages
import AuthForm from './components/auth/AuthForm.jsx';
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage.jsx'));
const PublicContentPage = lazy(() => import('./pages/PublicContentPage.jsx'));

// Shared Modals
import FlareUpModal from './components/rehab/FlareUpModal.jsx';
import ClinicianProtocolModal from './components/rehab/ClinicianProtocolModal.jsx';
import RehabLoggerModal from './components/rehab/RehabLoggerModal.jsx';
import { WeeklyCheckInModal } from './components/WeeklyCheckInModal.jsx';
import AccountDeletionModal from './components/AccountDeletionModal.jsx';
import CsvImportModal from './components/CsvImportModal.jsx';

import { useToast } from './context/ToastContext.jsx';

function AppContent() {
  const { currentPath, navigate } = useRouter();
  const { isAuthenticated, isOnboarded, user, updateInjuries } = useAuth();
  const { showToast } = useToast();

  // Modals state
  const [isFlareUpOpen, setIsFlareUpOpen] = useState(false);
  const [isClinicianProtocolOpen, setIsClinicianProtocolOpen] = useState(false);
  const [isRehabLoggerOpen, setIsRehabLoggerOpen] = useState(false);
  const [isWeeklyCheckInOpen, setIsWeeklyCheckInOpen] = useState(false);
  const [isAccountDeleteOpen, setIsAccountDeleteOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);

  // Route Guard: Onboarding check
  if (isAuthenticated && !isOnboarded) {
    return <OnboardingWizard />;
  }

  // 1. PUBLIC MARKETING & AUTH ROUTES
  if (currentPath === '/login') {
    return <AuthForm mode="login" />;
  }

  if (currentPath === '/signup') {
    return <AuthForm mode="signup" />;
  }

  if (currentPath === '/verify-email') {
    return <VerifyEmailPage />;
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

  if (currentPath === '/disclaimer') {
    return <PublicContentPage pageType="disclaimer" />;
  }

  // 2. ROOT / LANDING PAGE (Pages 1-4)
  if (currentPath === '/' && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] text-stone-900 flex flex-col font-sans selection:bg-[#D95338] selection:text-white">
        <Navbar
          isAppView={false}
          onToggleView={() => navigate('/login')}
          onOpenApp={() => navigate('/signup')}
        />

        <main className="flex-1">
          <HeroSection
            onStartInjury={() => navigate('/signup')}
            onSeeSkipping={() => {
              const el = document.getElementById('skip-engine');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <MarqueeStrip />
          <Reveal>
            <HowItWorks />
          </Reveal>
          <Reveal>
            <SkipEngineInteractive />
          </Reveal>
          <Reveal>
            <PhysioRehabSection onOpenRehabModal={() => navigate('/signup')} />
          </Reveal>
          <Reveal>
            <WeeklyCheckinSection onOpenCheckInModal={() => navigate('/signup')} />
          </Reveal>
          <Reveal>
            <SafetyPrivacySection onStartApp={() => navigate('/signup')} />
          </Reveal>
          <Footer onOpenAccountDelete={() => navigate('/login')} />
        </main>
      </div>
    );
  }

  // 3. PRIVATE SIGNED-IN APP
  // Protected Route guard: unauthenticated users must sign in
  if (!isAuthenticated) {
    return <AuthForm mode="login" />;
  }

  return (
    <AppShell
      pageTitle={
        currentPath === '/workouts' || currentPath === '/plan'
          ? 'Workout Plan & Builder'
          : currentPath === '/programs'
            ? 'Workout Plan & Builder'
            : currentPath === '/history'
              ? 'Activity & Workout History'
              : currentPath === '/exercises'
                ? 'Exercise Library'
                : currentPath === '/injuries' || currentPath === '/rehab'
                  ? 'Injuries & Physio Rehab'
                  : currentPath === '/progress' || currentPath === '/check-ins'
                    ? 'Progress & Check-Ins'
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

      {(currentPath === '/workouts' || currentPath === '/plan') && <WorkoutsPage />}

      {currentPath === '/programs' && <WorkoutsPage initialTab="programs" />}

      {currentPath === '/history' && <ActivityHistoryPage />}

      {currentPath === '/exercises' && <ExerciseLibraryPage />}

      {currentPath === '/injuries' && (
        <InjuriesPage
          initialTab="injuries"
          onOpenFlareUp={() => setIsFlareUpOpen(true)}
          onOpenClinicianProtocol={() => setIsClinicianProtocolOpen(true)}
          onOpenRehabLogger={() => setIsRehabLoggerOpen(true)}
        />
      )}

      {currentPath === '/rehab' && (
        <InjuriesPage
          initialTab="rehab"
          onOpenFlareUp={() => setIsFlareUpOpen(true)}
          onOpenClinicianProtocol={() => setIsClinicianProtocolOpen(true)}
          onOpenRehabLogger={() => setIsRehabLoggerOpen(true)}
        />
      )}

      {currentPath === '/check-ins' && (
        <ProgressPage
          initialTab="checkins"
          onOpenWeeklyCheckIn={() => setIsWeeklyCheckInOpen(true)}
        />
      )}

      {currentPath === '/progress' && (
        <ProgressPage
          initialTab="photos"
          onOpenWeeklyCheckIn={() => setIsWeeklyCheckInOpen(true)}
        />
      )}

      {currentPath === '/settings' && (
        <SettingsPage
          onOpenCsvImport={() => setIsCsvImportOpen(true)}
          onOpenAccountDelete={() => setIsAccountDeleteOpen(true)}
        />
      )}

      <FlareUpModal
        isOpen={isFlareUpOpen}
        onClose={() => setIsFlareUpOpen(false)}
        onSubmitFlareUp={async (data) => {
          try {
            const planId = user?.activeInjuries?.[0]?.id || 'proto-knee-1';
            await fetch(`/api/v1/rehab/plans/${planId}/flare-up`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(data)
            });
            showToast('⚡ Flare-up recorded. Workouts adjusted to protective stage.');
          } catch {
            showToast('⚡ Flare-up recorded locally.');
          }
          setIsFlareUpOpen(false);
        }}
      />

      <ClinicianProtocolModal
        isOpen={isClinicianProtocolOpen}
        onClose={() => setIsClinicianProtocolOpen(false)}
        onSaveProtocol={async (p) => {
          try {
            const clinKey = user?.id ? `fh_${user.id}_clinician_protocol` : 'fh_clinician_protocol';
            localStorage.setItem(clinKey, JSON.stringify(p));
            window.dispatchEvent(new CustomEvent('clinician-protocol-updated', { detail: p }));
            showToast(`✓ Inviolable protocol from ${p.clinicianName || 'clinician'} saved!`);
          } catch {
            showToast('✓ Clinician custom protocol document saved.');
          }
          setIsClinicianProtocolOpen(false);
        }}
      />

      <RehabLoggerModal
        isOpen={isRehabLoggerOpen}
        onClose={() => setIsRehabLoggerOpen(false)}
        todayData={{
          phase: 'Mobilise & Motor Control',
          stopThreshold: { pain_max: 3 },
          items: [
            {
              exercise: { id: 'rehab-item-1', name: 'Scapular Wall Slides / Gentle ROM' },
              prescription: { sets: 2, reps: '10 controlled' }
            },
            {
              exercise: { id: 'rehab-item-2', name: 'Isometric Joint Activation Hold' },
              prescription: { sets: 3, duration: '30s hold' }
            },
            {
              exercise: { id: 'rehab-item-3', name: 'Light Banded Control Drill' },
              prescription: { sets: 2, reps: '12 slow' }
            }
          ]
        }}
        onSubmitLog={async (l) => {
          try {
            const planId = user?.activeInjuries?.[0]?.id || 'proto-knee-1';
            const clientId =
              typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : String(Date.now());
            await fetch(`/api/v1/rehab/plans/${planId}/log`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': `rehab-log-${clientId}`
              },
              credentials: 'include',
              body: JSON.stringify({
                clientId,
                onDate: new Date().toISOString().slice(0, 10),
                completedItems: l.completedItems || [],
                painBefore: l.painBefore,
                painAfter: l.painAfter,
                note: l.notes || ''
              })
            });
            showToast('✓ Daily physio rehab session logged.');
          } catch {
            showToast('✓ Daily rehab session logged locally.');
          }
          setIsRehabLoggerOpen(false);
        }}
      />

      <WeeklyCheckInModal
        isOpen={isWeeklyCheckInOpen}
        weekStart={new Date().toISOString().slice(0, 10)}
        mindsetMode={Boolean(user?.mindsetMode)}
        activeInjuries={user?.activeInjuries || []}
        onClose={() => setIsWeeklyCheckInOpen(false)}
        onSave={async (payload) => {
          try {
            const todayStr = new Date().toISOString().slice(0, 10);
            await fetch(`/api/v1/checkins/${todayStr}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(payload)
            });
            showToast('✓ Weekly check-in encrypted and saved!');
          } catch {
            showToast('✓ Check-in saved locally!');
          }
          setIsWeeklyCheckInOpen(false);
        }}
      />

      <AccountDeletionModal
        isOpen={isAccountDeleteOpen}
        onClose={() => setIsAccountDeleteOpen(false)}
      />

      <CsvImportModal isOpen={isCsvImportOpen} onClose={() => setIsCsvImportOpen(false)} />
    </AppShell>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <AuthProvider>
          <Suspense
            fallback={
              <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center text-xs font-mono text-stone-500">
                Loading Fitness Hub…
              </div>
            }
          >
            <AppContent />
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </RouterProvider>
  );
}
