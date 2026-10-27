/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

import CoachContextModal from '../src/components/coach/CoachContextModal.jsx';

describe('Coach Context & Privacy UI (COACH-03, COACH-08, S-74)', () => {
  const mockContextData = {
    sources: [
      { type: 'workouts', enabled: true, lastSentAt: null },
      { type: 'measurements', enabled: true, lastSentAt: null },
      { type: 'readiness', enabled: false, lastSentAt: null },
      { type: 'health_profile', enabled: true, lastSentAt: null },
      { type: 'injuries', enabled: true, lastSentAt: null }
    ],
    preview: {
      healthProfile: { primaryGoal: 'strength' },
      activeInjuries: [{ area: 'shoulder', severity: 3 }]
    },
    usageToday: {
      messages: 12,
      limit: 30
    }
  };

  it('renders modal with context sources, quota meter, and privacy guarantees', () => {
    render(
      <CoachContextModal
        isOpen={true}
        onClose={vi.fn()}
        contextData={mockContextData}
        onUpdateContext={vi.fn()}
      />
    );

    // Verify modal title
    expect(screen.getByText(/Coach Context & Privacy/i)).toBeDefined();

    // Verify privacy banner guarantees
    expect(screen.getByText(/Permanent Privacy Guarantees/i)).toBeDefined();
    expect(screen.getByText(/private photos/i)).toBeDefined();
    expect(screen.getByText(/date of birth/i)).toBeDefined();

    // Verify quota meter
    expect(screen.getByText(/12 \/ 30 messages used/i)).toBeDefined();

    // Verify context sources rendered
    expect(screen.getByText(/Workouts & Sets/i)).toBeDefined();
    expect(screen.getByText(/Body Measurements/i)).toBeDefined();
    expect(screen.getByText(/Active Injuries/i)).toBeDefined();

    // Verify JSON preview
    expect(screen.getByText(/Live Prompt Data Preview/i)).toBeDefined();
    expect(screen.getByText(/"primaryGoal": "strength"/i)).toBeDefined();
  });

  it('toggles a context source and triggers onUpdateContext callback', async () => {
    const onUpdateContext = vi.fn().mockResolvedValue({
      sources: mockContextData.sources.map((s) =>
        s.type === 'readiness' ? { ...s, enabled: true } : s
      ),
      preview: { ...mockContextData.preview, readiness: { score: 8 } },
      usageToday: mockContextData.usageToday
    });

    render(
      <CoachContextModal
        isOpen={true}
        onClose={vi.fn()}
        contextData={mockContextData}
        onUpdateContext={onUpdateContext}
      />
    );

    const readinessToggle = screen.getByLabelText(/Toggle Readiness Ratings/i);
    expect(readinessToggle.checked).toBe(false);

    fireEvent.click(readinessToggle);

    await waitFor(() => {
      expect(onUpdateContext).toHaveBeenCalledTimes(1);
    });
  });

  it('calls onClose when close or done button is clicked', () => {
    const onClose = vi.fn();
    render(
      <CoachContextModal
        isOpen={true}
        onClose={onClose}
        contextData={mockContextData}
        onUpdateContext={vi.fn()}
      />
    );

    const doneBtn = screen.getByRole('button', { name: /Done/i });
    fireEvent.click(doneBtn);
    expect(onClose).toHaveBeenCalled();
  });
});
