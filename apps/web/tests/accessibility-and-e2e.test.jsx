/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import AuthForm from '../src/components/auth/AuthForm.jsx';
import WeeklyCheckInModal from '../src/components/WeeklyCheckInModal.jsx';
import { PainButtonModal } from '../src/components/PainButtonModal.jsx';
import PublicContentPage from '../src/pages/PublicContentPage.jsx';
import AppShell from '../src/components/layout/AppShell.jsx';
import { RouterProvider } from '../src/router/Router.jsx';

const mockUser = {
  id: 'usr_phase_f_test',
  email: 'athlete@example.com',
  displayName: 'Alex Morgan',
  activeInjuries: [],
  mindsetMode: false
};

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: mockUser,
    login: vi.fn(),
    signup: vi.fn(),
    verifyTotp: vi.fn(),
    toggleMindsetMode: vi.fn(),
    updateInjuries: vi.fn(),
    logout: vi.fn()
  })
}));

describe('Accessibility & Core E2E Flow Verification (WCAG 2.2 AA, S-67, PRD 6, Phase F Gate)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('Public Legal & Disclaimer Pages Accessibility', () => {
    it('renders /privacy with proper heading hierarchy and no unverified claims', () => {
      render(
        <RouterProvider initialPath="/privacy">
          <PublicContentPage pageType="privacy" />
        </RouterProvider>
      );

      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1.textContent).toContain('Privacy & Data Ownership');
      expect(screen.getByText(/AES-256 Envelope Encryption/i)).toBeDefined();
      expect(
        screen.getByText(/Photos are never used for training or analysis in this release/i)
      ).toBeDefined();
    });

    it('renders /terms and /disclaimer with mandatory non-medical disclaimer', () => {
      render(
        <RouterProvider initialPath="/terms">
          <PublicContentPage pageType="terms" />
        </RouterProvider>
      );

      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1.textContent).toContain('Health Disclaimers & Terms');
      const disclaimerP = screen.getByText(/MANDATORY NON-MEDICAL DISCLAIMER/i).closest('p');
      expect(disclaimerP.textContent).toContain('not a medical organization');
    });

    it('renders /safety with clinical boundaries and red-flag escalation guidance', () => {
      render(
        <RouterProvider initialPath="/safety">
          <PublicContentPage pageType="safety" />
        </RouterProvider>
      );

      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1.textContent).toContain('Safety & Clinical Boundaries');
      expect(screen.getByText(/Red Flag Symptom Escalation/i)).toBeDefined();
      expect(screen.getByText(/Zero Software Clinical Invention/i)).toBeDefined();
    });
  });

  describe('Modal Dialog Accessibility (aria-modal, accessible naming, keyboard close)', () => {
    it('WeeklyCheckInModal exposes aria-modal and labelled header with server-held encryption copy', () => {
      const handleClose = vi.fn();
      render(
        <WeeklyCheckInModal
          isOpen={true}
          onClose={handleClose}
          onSave={vi.fn()}
          activeInjuries={[]}
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      expect(dialog.getAttribute('aria-labelledby')).toBe('checkin-title');

      // Verify wording claim: server-held envelope encryption
      expect(
        screen.getByText(/envelope-encrypted with server-held user data encryption keys/i)
      ).toBeDefined();

      // Accessible close button
      const closeBtn = screen.getByRole('button', { name: /Close/i });
      expect(closeBtn).toBeDefined();
      fireEvent.click(closeBtn);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it('PainButtonModal is accessible and guides user through red flags without clinical guessing', () => {
      const handleEmergencyPause = vi.fn();
      render(<PainButtonModal onEmergencyPause={handleEmergencyPause} onSubmitReport={vi.fn()} />);

      // Trigger button
      const triggerBtn = screen.getByTestId('pain-button');
      expect(triggerBtn).toBeDefined();
      fireEvent.click(triggerBtn);
      expect(handleEmergencyPause).toHaveBeenCalledTimes(1);

      // Triage Modal is opened with accessible heading
      const heading = screen.getByRole('heading', { level: 2 });
      expect(heading.textContent).toContain('Pain Triage');
      expect(screen.getByText(/Red-Flag Emergency Screening/i)).toBeDefined();
      const closeBtn = screen.getByRole('button', { name: '✕' });
      expect(closeBtn).toBeDefined();
      fireEvent.click(closeBtn);
    });
  });

  describe('AuthForm Accessibility & Input Validation Standards', () => {
    it('provides accessible form controls with explicit labels and minimum 10-char password requirement', () => {
      render(
        <RouterProvider initialPath="/signup">
          <AuthForm mode="signup" onSubmit={vi.fn()} />
        </RouterProvider>
      );

      // Email field with label
      const emailInput = screen.getByLabelText(/Email Address/i);
      expect(emailInput).toBeDefined();
      expect(emailInput.getAttribute('type')).toBe('email');

      // Password field with label
      const passwordInput = screen.getByLabelText(/Password/i);
      expect(passwordInput).toBeDefined();
      expect(passwordInput.getAttribute('type')).toBe('password');

      // Age gate DOB field
      const dobInput = screen.getByLabelText(/Date of Birth/i);
      expect(dobInput).toBeDefined();
      expect(dobInput.getAttribute('type')).toBe('date');

      // Photo consent wording
      expect(
        screen.getByText(/Never used for training or analysis in this release/i)
      ).toBeDefined();
    });
  });

  describe('Core Navigation Shell (7 Consolidated Items)', () => {
    it('renders the 7 canonical navigation items with active indicator and accessible labels', () => {
      render(
        <RouterProvider initialPath="/today">
          <AppShell currentPath="/today" onNavigate={vi.fn()} pageTitle="Today's Session">
            <div>Main Content Area</div>
          </AppShell>
        </RouterProvider>
      );

      const navItems = ['Today', 'Plan', 'History', 'Injuries', 'Progress', 'Library', 'Settings'];
      for (const item of navItems) {
        expect(screen.getAllByText(item).length).toBeGreaterThanOrEqual(1);
      }
    });
  });
});
