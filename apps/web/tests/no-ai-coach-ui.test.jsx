/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import SettingsPage from '../src/pages/SettingsPage.jsx';
import Navbar from '../src/components/landing/Navbar.jsx';
import HeroSection from '../src/components/landing/HeroSection.jsx';
import HowItWorks from '../src/components/landing/HowItWorks.jsx';
import WeeklyCheckinSection from '../src/components/landing/WeeklyCheckinSection.jsx';
import SafetyPrivacySection from '../src/components/landing/SafetyPrivacySection.jsx';
import PublicContentPage from '../src/pages/PublicContentPage.jsx';
import AppShell from '../src/components/layout/AppShell.jsx';
import { RouterProvider } from '../src/router/Router.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 3 / Phase B: Flags and AI Removal UI Tests', () => {
  it('marketing navbar does not contain any link or button to AI coach', () => {
    render(
      <RouterProvider initialPath="/">
        <Navbar onOpenApp={() => {}} isAppView={false} onToggleView={() => {}} />
      </RouterProvider>
    );
    expect(screen.queryByText(/AI coach/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /AI coach/i })).toBeNull();
  });

  it('SafetyPrivacySection copy reflects rule-based safety without AI coach claims', () => {
    render(<SafetyPrivacySection onStartApp={() => {}} />);
    expect(screen.queryByText(/Honest AI/i)).toBeNull();
    expect(screen.getByText(/Rule-Based Safety/i)).toBeDefined();
    expect(screen.getByText(/Never guesses with injuries/i)).toBeDefined();
    expect(screen.queryByText(/what the AI coach sees/i)).toBeNull();
  });

  it('SettingsPage does not present an AI Coach consent or AI model provider configuration', () => {
    render(
      <RouterProvider initialPath="/settings">
        <AuthProvider>
          <ToastProvider>
            <SettingsPage onOpenCsvImport={() => {}} onOpenAccountDelete={() => {}} />
          </ToastProvider>
        </AuthProvider>
      </RouterProvider>
    );

    // AI Coach Planning consent toggle must not be present
    expect(screen.queryByText(/AI Coach Planning/i)).toBeNull();

    // AI Model & Server Provider card must not be present
    expect(screen.queryByText(/AI Coach Model & Server Provider/i)).toBeNull();
    expect(screen.queryByText(/Configure AI Model/i)).toBeNull();
  });

  it('scans all public landing components and pages to ensure no "AI" or "coach" wording exists', () => {
    const components = [
      <SafetyPrivacySection key="safety" onStartApp={() => {}} />,
      <Navbar key="nav" onOpenApp={() => {}} isAppView={false} onToggleView={() => {}} />,
      <HeroSection key="hero" onStartInjury={() => {}} onSeeSkipping={() => {}} />,
      <HowItWorks key="how" />,
      <WeeklyCheckinSection key="checkin" onOpenCheckInModal={() => {}} />,
      <PublicContentPage key="features" pageType="features" />,
      <PublicContentPage key="safetyPage" pageType="safety" />,
      <PublicContentPage key="privacyPage" pageType="privacy" />,
      <PublicContentPage key="termsPage" pageType="terms" />,
      <AppShell key="shell" pageTitle="Test Page"><div>Content</div></AppShell>
    ];

    for (const comp of components) {
      const { container } = render(
        <RouterProvider initialPath="/">
          <AuthProvider>
            <ToastProvider>
              {comp}
            </ToastProvider>
          </AuthProvider>
        </RouterProvider>
      );

      // Assert no standalone words 'ai' or 'coach' in visible text content
      expect(container.textContent).not.toMatch(/\b(ai|coach)\b/i);
      cleanup();
    }
  });
});



