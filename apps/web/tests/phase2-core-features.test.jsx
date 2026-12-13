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

  it('SettingsPage supports System default, Light, and Dark theme preferences', () => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('fh_theme');

    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));

    try {
      render(
        <ToastProvider>
          <SettingsPage onOpenCsvImport={vi.fn()} onOpenAccountDelete={vi.fn()} />
        </ToastProvider>
      );

      // Expand Appearance & Theme section first
      const appearanceBtn = screen.getByRole('button', { name: /Appearance & Theme/i });
      expect(appearanceBtn.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(appearanceBtn);
      expect(appearanceBtn.getAttribute('aria-expanded')).toBe('true');

      const systemRadio = screen.getByRole('radio', { name: 'System' });
      const lightRadio = screen.getByRole('radio', { name: 'Light' });
      const darkRadio = screen.getByRole('radio', { name: 'Dark' });

      expect(systemRadio.getAttribute('aria-checked')).toBe('true');

      fireEvent.click(darkRadio);
      expect(darkRadio.getAttribute('aria-checked')).toBe('true');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem('fh_theme')).toBe('dark');

      fireEvent.click(lightRadio);
      expect(lightRadio.getAttribute('aria-checked')).toBe('true');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(localStorage.getItem('fh_theme')).toBe('light');

      fireEvent.click(systemRadio);
      expect(systemRadio.getAttribute('aria-checked')).toBe('true');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem('fh_theme')).toBe('system');

      // Live status badges & Units selector in Athlete Profile
      expect(screen.getByText('2FA Off')).toBeTruthy();
      expect(screen.getByText('3/3 granted')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Athlete Profile & Equipment/i }));
      expect(screen.getByRole('option', { name: 'Metric (kg / cm)' })).toBeTruthy();
      expect(screen.getByRole('option', { name: 'Imperial (lb / in)' })).toBeTruthy();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});
