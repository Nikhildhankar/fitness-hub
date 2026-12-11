/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const mockUser = {
  id: 'user-polish-1',
  email: 'athlete@fitnesshub.local',
  displayName: 'Alex',
  activeInjuries: [
    {
      id: 'inj-1',
      area: 'shoulder_r',
      name: 'Right Shoulder Impingement',
      severity: 6,
      status: 'active'
    }
  ]
};

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: mockUser,
    isAuthenticated: true,
    logout: vi.fn()
  })
}));

vi.mock('../src/router/Router.jsx', () => ({
  useRouter: () => ({
    currentPath: '/today',
    navigate: vi.fn()
  })
}));

const mockShowToast = vi.fn();
vi.mock('../src/context/ToastContext.jsx', () => ({
  useToast: () => ({
    showToast: mockShowToast
  })
}));

import TodayWorkoutView from '../src/components/app/TodayWorkoutView.jsx';
import AppShell from '../src/components/layout/AppShell.jsx';

describe('Pre-Deploy Productivity & Polish Features', () => {
  beforeEach(() => {
    localStorage.clear();
    mockShowToast.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers inline Swap Safe alternatives for flagged exercises and swaps to an ALLOW exercise', () => {
    render(<TodayWorkoutView />);

    // Shoulder injury makes Overhead barbell press flagged -> Swap Safe button appears
    const swapButtons = screen.getAllByText('Swap Safe');
    expect(swapButtons.length).toBeGreaterThan(0);

    fireEvent.click(swapButtons[0]);
    expect(screen.getByText('Safe ALLOW Alternatives')).toBeDefined();

    // Pick the first safe alternative button inside the tray
    const tray = screen.getByText('Safe ALLOW Alternatives').parentElement;
    const altButtons = tray.querySelectorAll('button');
    expect(altButtons.length).toBeGreaterThan(0);

    const chosenName = altButtons[0].textContent;
    fireEvent.click(altButtons[0]);

    expect(mockShowToast).toHaveBeenCalledWith(expect.stringContaining(chosenName));
  });

  it('persists logged sets in per-user localStorage draft across remounts and supports set deletion', () => {
    const { unmount } = render(<TodayWorkoutView />);

    // Starts empty (no hardcoded sample sets)
    expect(screen.getAllByText('0 sets logged').length).toBeGreaterThan(0);

    // Log a set via FastSetLogger
    const logBtn = screen.getByText(/Log Set/i);
    fireEvent.click(logBtn);
    expect(screen.getAllByText('1 sets logged').length).toBeGreaterThan(0);

    // Unmount & remount -> draft persists
    unmount();
    render(<TodayWorkoutView />);
    expect(screen.getAllByText('1 sets logged').length).toBeGreaterThan(0);

    // Delete the set
    const deleteBtn = screen.getByLabelText('Remove set 1');
    fireEvent.click(deleteBtn);
    expect(screen.getAllByText('0 sets logged').length).toBeGreaterThan(0);
  });

  it('renders collapsible Daily Readiness bar on TodayWorkoutView', () => {
    render(<TodayWorkoutView />);

    expect(screen.getByText('Daily Readiness')).toBeDefined();
    const checkInBtn = screen.getByText('Check in');
    fireEvent.click(checkInBtn);

    expect(screen.getByText('Hide')).toBeDefined();
    expect(screen.getByText(/Sleep Quality/i)).toBeDefined();
  });

  it('renders Offline indicator pill in AppShell when navigator.onLine is false', () => {
    const onLineGetter = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);

    render(
      <AppShell pageTitle="Today Dashboard">
        <div>Child Content</div>
      </AppShell>
    );

    const pill = screen.getByTestId('sync-status-pill');
    expect(pill.textContent).toContain('Offline');
    onLineGetter.mockRestore();
  });
});
