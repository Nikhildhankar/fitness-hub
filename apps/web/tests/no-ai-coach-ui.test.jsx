/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import SettingsPage from '../src/pages/SettingsPage.jsx';
import Navbar from '../src/components/landing/Navbar.jsx';
import SafetyPrivacySection from '../src/components/landing/SafetyPrivacySection.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 3: Flags and AI Removal UI Tests', () => {
  it('marketing navbar does not contain any link or button to AI coach', () => {
    render(<Navbar onOpenApp={() => {}} isAppView={false} onToggleView={() => {}} />);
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
      <AuthProvider>
        <ToastProvider>
          <SettingsPage onOpenCsvImport={() => {}} onOpenAccountDelete={() => {}} />
        </ToastProvider>
      </AuthProvider>
    );

    // AI Coach Planning consent toggle must not be present
    expect(screen.queryByText(/AI Coach Planning/i)).toBeNull();

    // AI Model & Server Provider card must not be present
    expect(screen.queryByText(/AI Coach Model & Server Provider/i)).toBeNull();
    expect(screen.queryByText(/Configure AI Model/i)).toBeNull();
  });
});
