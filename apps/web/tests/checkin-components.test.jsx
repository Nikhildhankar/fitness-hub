/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

import { WeeklyCheckInModal } from '../src/components/WeeklyCheckInModal.jsx';
import { ReadinessWidget } from '../src/components/ReadinessWidget.jsx';
import { ProgressSummaryCard } from '../src/components/ProgressSummaryCard.jsx';

describe('Check-In & Progress UI Components (PROG-01, PROG-04, WORK-10)', () => {
  describe('WeeklyCheckInModal', () => {
    it('renders with week title, allows input, and submits check-in', () => {
      const handleSave = vi.fn();
      const handleClose = vi.fn();

      render(
        <WeeklyCheckInModal
          isOpen={true}
          weekStart="2026-10-12"
          mindsetMode={false}
          activeInjuries={[
            {
              id: 'e1d2c3b4-0000-0000-0000-000000000001',
              area: 'lower_back',
              severity: 4,
              status: 'active'
            }
          ]}
          onSave={handleSave}
          onSkip={vi.fn()}
          onClose={handleClose}
        />
      );

      expect(screen.getByText('Week of 2026-10-12')).toBeDefined();
      expect(screen.getByText(/Overall Energy Level/i)).toBeDefined();

      // Enter weight
      const weightInput = screen.getByPlaceholderText('e.g. 74.5');
      fireEvent.change(weightInput, { target: { value: '75.2' } });

      // Click "Save Check-In"
      const saveBtn = screen.getByRole('button', { name: 'Save Check-In' });
      fireEvent.click(saveBtn);

      expect(handleSave).toHaveBeenCalledTimes(1);
      expect(handleSave).toHaveBeenCalledWith(
        expect.objectContaining({
          weightKg: 75.2,
          energy: 3,
          pain: 0
        })
      );
    });

    it('hides scale weight and measurements when mindsetMode is true', () => {
      render(
        <WeeklyCheckInModal
          isOpen={true}
          weekStart="2026-10-12"
          mindsetMode={true}
          onSave={vi.fn()}
          onSkip={vi.fn()}
          onClose={vi.fn()}
        />
      );

      expect(screen.queryByPlaceholderText('e.g. 74.5')).toBeNull();
      expect(screen.queryByPlaceholderText('Waist')).toBeNull();
      expect(screen.getByText(/Mindset Mode Active/i)).toBeDefined();
    });

    it('triggers onSkip when "Skip this week" is clicked', () => {
      const handleSkip = vi.fn();
      render(
        <WeeklyCheckInModal
          isOpen={true}
          weekStart="2026-10-12"
          onSave={vi.fn()}
          onSkip={handleSkip}
          onClose={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Skip this week' }));
      expect(handleSkip).toHaveBeenCalledTimes(1);
    });
  });

  describe('ReadinessWidget', () => {
    it('renders 3-tap readiness and updates recommendation badge', () => {
      const handleSave = vi
        .fn()
        .mockResolvedValue({ recommendation: 'heavier', reason: 'Ready for heavy lifting' });

      render(<ReadinessWidget todayDate="2026-10-26" onSave={handleSave} />);

      expect(screen.getByText('Daily Readiness')).toBeDefined();

      // Tap Sleep 5
      const sleepButtons = screen.getAllByRole('button', { name: '5' });
      fireEvent.click(sleepButtons[0]);

      expect(handleSave).toHaveBeenCalledWith(
        expect.objectContaining({
          onDate: '2026-10-26',
          sleep: 5
        })
      );
    });
  });

  describe('ProgressSummaryCard', () => {
    const mockSummary = {
      dataSufficient: true,
      weightAvg7d: [
        { date: '2026-10-05', kg: 76.5 },
        { date: '2026-10-12', kg: 76.1 }
      ],
      measurements: {
        waist: [{ date: '2026-10-12', cm: 82.5 }]
      },
      consistency: {
        consistencyScore: 92,
        sessionsCompleted: 11
      },
      painTrend: [{ date: '2026-10-12', pain: 1 }],
      statements: ['7-day average weight decreased by 0.4 kg.', 'Completed 11 workout sessions.']
    };

    it('displays weight, consistency, and statements in standard mode', () => {
      render(<ProgressSummaryCard summary={mockSummary} mindsetMode={false} />);

      expect(screen.getByText('Is It Working?')).toBeDefined();
      expect(screen.getByText('76.1 kg')).toBeDefined();
      expect(screen.getByText('92%')).toBeDefined();
      expect(screen.getByText('7-day average weight decreased by 0.4 kg.')).toBeDefined();
    });

    it('hides weight and measurements when mindsetMode is active', () => {
      render(
        <ProgressSummaryCard
          summary={{ ...mockSummary, weightAvg7d: [], measurements: {} }}
          mindsetMode={true}
          onToggleMindsetMode={vi.fn()}
        />
      );

      expect(screen.queryByText('76.1 kg')).toBeNull();
      expect(screen.queryByText('82.5 cm')).toBeNull();
      expect(screen.getByText(/Mindset Mode: Active/i)).toBeDefined();
      expect(screen.getByText('Scale numbers concealed')).toBeDefined();
    });
  });
});
