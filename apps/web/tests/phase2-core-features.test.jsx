// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ProgressSummaryCard from '../src/components/ProgressSummaryCard.jsx';
import SettingsPage from '../src/pages/SettingsPage.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      displayName: 'Alex',
      timezone: 'Asia/Kolkata',
      locale: 'en',
      consents: { health_data: true, photos: true, reminders: true }
    },
    updateProfile: vi.fn(),
    updateConsents: vi.fn()
  })
}));

describe('Phase 2 Core Features', () => {
  it('ProgressSummaryCard renders accessible pain and weight trend charts and hides weight in mindsetMode', () => {
    const summary = {
      dataSufficient: true,
      consistency: { consistencyScore: 85, sessionsCompleted: 12 },
      weightAvg7d: [{ kg: 74.2 }, { kg: 74.0 }],
      painTrend: [{ pain: 4 }, { pain: 2 }],
      statements: ['Consistent 3+ sessions/week']
    };

    const { rerender } = render(<ProgressSummaryCard summary={summary} mindsetMode={false} />);
    expect(screen.getByRole('img', { name: /Weight trend across 2 check-ins/i })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Pain score trend across 2 logs/i })).toBeTruthy();

    rerender(<ProgressSummaryCard summary={summary} mindsetMode={true} />);
    expect(screen.queryByRole('img', { name: /Weight trend/i })).toBeNull();
    expect(screen.getByRole('img', { name: /Pain score trend across 2 logs/i })).toBeTruthy();
  });

  it('SettingsPage toggles dark mode class and persists preference', () => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('fh_theme');

    render(
      <ToastProvider>
        <SettingsPage onOpenCsvImport={vi.fn()} onOpenAccountDelete={vi.fn()} />
      </ToastProvider>
    );

    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('fh_theme')).toBe('dark');

    fireEvent.click(toggle);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('fh_theme')).toBe('light');
  });
});
