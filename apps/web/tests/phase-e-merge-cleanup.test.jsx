/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import AppShell from '../src/components/layout/AppShell.jsx';
import AuthForm from '../src/components/auth/AuthForm.jsx';
import {
  validateSignupForm,
  validateLoginForm,
  isAdult,
  calculateAge,
  MIN_PASSWORD_LENGTH,
} from '../src/components/auth/authSchema.js';
import InjuriesPage from '../src/pages/InjuriesPage.jsx';
import ProgressPage from '../src/pages/ProgressPage.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mockUser = {
  id: 'usr_phase_e_test',
  email: 'athlete@example.com',
  displayName: 'Jordan Walker',
  activeInjuries: [
    {
      id: 'inj-knee-test',
      area: 'knee_r',
      name: 'Right Patellar Tendonitis',
      severity: 4,
      status: 'active',
      side: 'right',
      onset: 'gradual',
    },
  ],
  mindsetMode: false,
};

let currentPath = '/today';
const mockNavigate = vi.fn((path) => {
  currentPath = path;
});
const mockLogin = vi.fn();
const mockSignup = vi.fn();
const mockVerifyTotp = vi.fn();
const mockToggleMindsetMode = vi.fn();
const mockUpdateInjuries = vi.fn();

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: mockUser,
    login: mockLogin,
    signup: mockSignup,
    verifyTotp: mockVerifyTotp,
    toggleMindsetMode: mockToggleMindsetMode,
    updateInjuries: mockUpdateInjuries,
    logout: vi.fn(),
  }),
}));

vi.mock('../src/router/Router.jsx', () => ({
  useRouter: () => ({
    currentPath,
    navigate: mockNavigate,
  }),
  Link: ({ to, children }) => <a href={to}>{children}</a>,
}));

vi.mock('../src/context/ToastContext.jsx', () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

describe('Phase E: Merge and Cleanup Architecture & Dead-Control Gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPath = '/today';
  });

  describe('1. 7-Item Navigation Architecture in AppShell', () => {
    it('renders strictly the 7 core navigation items with no specializedItems duplicates', () => {
      render(
        <AppShell pageTitle="Today">
          <div>Dashboard Content</div>
        </AppShell>
      );

      // Verify the 7 core destinations
      expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Plan').length).toBeGreaterThan(0);
      expect(screen.getAllByText('History').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Injuries').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Progress').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Library').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Settings').length).toBeGreaterThan(0);

      // Verify specializedItems ('Clinical & Check-Ins') header is removed
      expect(screen.queryByText('Clinical & Check-Ins')).toBeNull();
    });

    it('navigates to primary routes when clicked', () => {
      render(
        <AppShell pageTitle="Today">
          <div>Dashboard Content</div>
        </AppShell>
      );

      const planButtons = screen.getAllByText('Plan');
      fireEvent.click(planButtons[0]);
      expect(mockNavigate).toHaveBeenCalledWith('/workouts');

      const injuryButtons = screen.getAllByText('Injuries');
      fireEvent.click(injuryButtons[0]);
      expect(mockNavigate).toHaveBeenCalledWith('/injuries');

      const progressButtons = screen.getAllByText('Progress');
      fireEvent.click(progressButtons[0]);
      expect(mockNavigate).toHaveBeenCalledWith('/progress');
    });
  });

  describe('2. Unified Auth Schema & AuthForm Component', () => {
    it('enforces min 10-char password, 18+ age, and health consent in schema', () => {
      // 1. Password under 10 chars rejected
      const shortPwd = validateSignupForm({
        email: 'test@example.com',
        password: 'Pass9',
        dob: '2000-01-01',
        consents: { health_data: true },
      });
      expect(shortPwd.valid).toBe(false);
      expect(shortPwd.errors.password).toContain(`${MIN_PASSWORD_LENGTH} characters`);

      // 2. Under-18 age rejected
      const underage = validateSignupForm({
        email: 'test@example.com',
        password: 'ValidPassword123!',
        dob: '2015-05-10',
        consents: { health_data: true },
      });
      expect(underage.valid).toBe(false);
      expect(underage.errors.dob).toContain('18 years old');

      // 3. Missing health_data consent rejected
      const noConsent = validateSignupForm({
        email: 'test@example.com',
        password: 'ValidPassword123!',
        dob: '1995-03-20',
        consents: { health_data: false },
      });
      expect(noConsent.valid).toBe(false);
      expect(noConsent.errors.health_data).toBeDefined();

      // 4. Valid submission passes
      const validForm = validateSignupForm({
        email: 'athlete@example.com',
        password: 'ValidPassword123!',
        dob: '1998-07-15',
        consents: { health_data: true },
      });
      expect(validForm.valid).toBe(true);
      expect(Object.keys(validForm.errors).length).toBe(0);
    });

    it('renders AuthForm in login mode and handles form submission', async () => {
      mockLogin.mockResolvedValueOnce({ code: 'AUTHENTICATED' });

      render(<AuthForm mode="login" />);

      expect(screen.getByText('Welcome Back')).toBeDefined();

      const emailInput = screen.getByLabelText(/Email Address/i);
      const passwordInput = screen.getByLabelText(/Password/i);
      const submitBtn = screen.getByRole('button', { name: /Sign In/i });

      fireEvent.change(emailInput, { target: { value: 'user@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'Password123!' } });
      fireEvent.click(submitBtn);

      expect(mockLogin).toHaveBeenCalledWith('user@example.com', 'Password123!');
    });

    it('renders AuthForm in signup mode with 18+ DOB calculation and consents', async () => {
      mockSignup.mockResolvedValueOnce({ code: 'REGISTERED' });

      render(<AuthForm mode="signup" />);

      expect(screen.getByText('Create Your Account')).toBeDefined();
      expect(screen.getByText(/Strict 18\+ requirement/i)).toBeDefined();

      const emailInput = screen.getByLabelText(/Email Address/i);
      const passwordInput = screen.getByLabelText(/Password \(min 10 chars\)/i);
      const dobInput = screen.getByLabelText(/Date of Birth/i);
      const submitBtn = screen.getByRole('button', { name: /Create Free Account/i });

      fireEvent.change(emailInput, { target: { value: 'newuser@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'StrongPassword123!' } });
      fireEvent.change(dobInput, { target: { value: '1995-06-20' } });

      fireEvent.click(submitBtn);

      expect(mockSignup).toHaveBeenCalledWith(
        'newuser@example.com',
        'StrongPassword123!',
        '1995-06-20',
        '',
        expect.objectContaining({ health_data: true })
      );
    });
  });

  describe('3. Merged Injuries & Physio Rehab Page', () => {
    it('renders sub-tabs and switches between Active Injuries and Physio Rehab', () => {
      render(<InjuriesPage initialTab="injuries" />);

      // Sub-tab buttons
      const injuriesTab = screen.getByText(/Active Sore Spots & Flags/i);
      const rehabTab = screen.getByText(/Physio Rehab & Return Ladders/i);

      expect(injuriesTab).toBeDefined();
      expect(rehabTab).toBeDefined();

      // On injuries tab: active injury is displayed
      expect(screen.getByText('Right Patellar Tendonitis')).toBeDefined();

      // Click on Physio Rehab sub-tab
      fireEvent.click(rehabTab);

      // On rehab tab: protocol area switcher and return ladder are displayed
      expect(screen.getByText('Active Rehab Area:')).toBeDefined();
      expect(screen.getByText('Right Knee')).toBeDefined();
    });

    it('initializes on Physio Rehab tab when initialTab="rehab" is passed', () => {
      render(<InjuriesPage initialTab="rehab" />);

      expect(screen.getByText('Active Rehab Area:')).toBeDefined();
      expect(screen.getByText(/Patellar Tendon Loading/i)).toBeDefined();
    });
  });

  describe('4. Merged Progress & Check-Ins Page', () => {
    it('renders sub-tabs and switches between Weekly Check-In and Photos Studio', () => {
      render(<ProgressPage initialTab="checkins" />);

      const checkinsTab = screen.getByText(/Weekly Check-In & Metrics/i);
      const photosTab = screen.getByText(/Progress Photos Studio/i);

      expect(checkinsTab).toBeDefined();
      expect(photosTab).toBeDefined();

      // On checkins tab: readiness and weekly status are rendered
      expect(screen.getByText(/Weekly Cadence/i)).toBeDefined();

      // Switch to photos tab
      fireEvent.click(photosTab);

      // On photos tab: photo capture and timeline controls are rendered
      expect(screen.getByText(/Take New Photo/i)).toBeDefined();
    });

    it('initializes on Photos Studio tab when initialTab="photos" is passed', () => {
      render(<ProgressPage initialTab="photos" />);

      expect(screen.getByText(/Take New Photo/i)).toBeDefined();
    });
  });

  describe('5. Dead-Control Verification Gate', () => {
    it('verifies interactive controls and modal triggers function without errors', () => {
      const handleOpenWeeklyCheckIn = vi.fn();
      render(<ProgressPage initialTab="checkins" onOpenWeeklyCheckIn={handleOpenWeeklyCheckIn} />);

      // Click "Start Weekly Check-In"
      const startBtns = screen.getAllByText(/Start Weekly Check-In/i);
      fireEvent.click(startBtns[0]);
      expect(handleOpenWeeklyCheckIn).toHaveBeenCalled();

      // Toggle Mindset Mode
      const mindsetBtns = screen.getAllByText(/Mindset Mode/i);
      fireEvent.click(mindsetBtns[0]);
      expect(mockToggleMindsetMode).toHaveBeenCalled();
    });
  });
});
