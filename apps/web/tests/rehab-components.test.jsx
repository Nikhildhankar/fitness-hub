/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import RehabPlanCard from '../src/components/rehab/RehabPlanCard.jsx';
import RehabLoggerModal from '../src/components/rehab/RehabLoggerModal.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Rehab UI Components (REHAB-01, REHAB-02, REHAB-08)', () => {
  describe('RehabPlanCard', () => {
    const mockPlan = {
      id: 'plan-uuid-1',
      source: 'app_protocol',
      state: 'phase_1',
      currentPhase: {
        id: 'phase-uuid-1',
        position: 1,
        name: 'Protect & Sparing',
        goals: ['Maintain neutral spine', 'Build core endurance'],
        frequency: 'Daily',
        stopThreshold: { pain_max: 3 },
        graduationCriteria: [
          { type: 'pain_max', value: 2, label: 'Pain <= 2/10' },
          { type: 'sessions_completed', value: 5, label: '5 sessions logged' },
          { type: 'rom_self_report', label: 'Pain-free range of motion' },
        ],
      },
      startedOn: '2026-09-01',
      phaseStartedOn: '2026-09-01',
    };

    const mockProtocol = {
      title: 'Lumbar Spine Motor Control Progression',
      reviewer: {
        name: 'Dr. Vikram Joshi',
        credential: 'MPT, Orthopedics',
        registrationNumber: 'PT-MH-2018-0442',
      },
    };

    const mockCriteriaProgress = [
      { label: 'Pain <= 2/10', met: true },
      { label: '5 sessions logged', met: false },
      { label: 'Pain-free range of motion', met: false },
    ];

    it('renders protocol title, phase badge, stop threshold, and goals', () => {
      render(
        <RehabPlanCard
          plan={mockPlan}
          protocol={mockProtocol}
          criteriaProgress={mockCriteriaProgress}
        />
      );

      expect(screen.getByText('Lumbar Spine Motor Control Progression')).toBeDefined();
      expect(screen.getByText(/Phase 1: Protect & Sparing/)).toBeDefined();
      expect(screen.getByText(/Dr. Vikram Joshi/)).toBeDefined();
      expect(screen.getByText(/Maintain neutral spine/)).toBeDefined();
      expect(screen.getByText(/3\/10/)).toBeDefined();
    });

    it('triggers onOpenLogger and onOpenFlareUp callbacks', () => {
      const handleOpenLogger = vi.fn();
      const handleOpenFlareUp = vi.fn();

      render(
        <RehabPlanCard
          plan={mockPlan}
          protocol={mockProtocol}
          criteriaProgress={mockCriteriaProgress}
          onOpenLogger={handleOpenLogger}
          onOpenFlareUp={handleOpenFlareUp}
        />
      );

      const logBtn = screen.getByText("Log Today's Rehab");
      fireEvent.click(logBtn);
      expect(handleOpenLogger).toHaveBeenCalledTimes(1);

      const flareBtn = screen.getByText('Flare-Up Triage');
      fireEvent.click(flareBtn);
      expect(handleOpenFlareUp).toHaveBeenCalledTimes(1);
    });

    it('opens confirmation modal and advances phase with explicit confirmation', async () => {
      const handleAdvance = vi.fn().mockResolvedValue({});

      render(
        <RehabPlanCard
          plan={mockPlan}
          protocol={mockProtocol}
          criteriaProgress={mockCriteriaProgress}
          onAdvancePhase={handleAdvance}
        />
      );

      const advanceBtn = screen.getByText(/Advance to Phase 2/);
      fireEvent.click(advanceBtn);

      // Verify modal opened
      expect(screen.getByText('User Confirmation (Mandatory)')).toBeDefined();

      // Check the mandatory confirmation checkbox
      const confirmCheck = screen.getByRole('checkbox', { name: /User Confirmation/i });
      fireEvent.click(confirmCheck);

      const submitBtn = screen.getByText('Confirm & Advance to Phase 2');
      fireEvent.click(submitBtn);

      expect(handleAdvance).toHaveBeenCalledTimes(1);
      expect(handleAdvance).toHaveBeenCalledWith(
        expect.objectContaining({
          userConfirms: true,
        })
      );
    });
  });

  describe('RehabLoggerModal', () => {
    const mockTodayData = {
      planId: 'plan-uuid-1',
      phaseName: 'Phase 1: Protect',
      notice: 'Stop any movement if pain rises above 3/10.',
      stopThreshold: { pain_max: 3 },
      items: [
        {
          exercise: { id: 'ex-1', name: 'McGill Curl-up' },
          dose: { sets: 3, reps: 5, hold_s: 10, rest_s: 30 },
          cues: ['Keep neck neutral, do not flex cervical spine'],
          kind: 'rehab',
        },
        {
          exercise: { id: 'ex-2', name: 'Bird-Dog Hold' },
          dose: { sets: 2, reps: 8, hold_s: 5, rest_s: 20 },
          cues: ['Brace core gently without holding breath'],
          kind: 'rehab',
        },
      ],
    };

    it('renders null when isOpen is false', () => {
      const { container } = render(
        <RehabLoggerModal
          isOpen={false}
          onClose={vi.fn()}
          todayData={mockTodayData}
          onSubmitLog={vi.fn()}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('renders prescribed items and submits completed log with pain ratings', async () => {
      const handleSubmit = vi.fn().mockResolvedValue({
        id: 'log-1',
        stepBack: false,
        message: null,
        criteriaProgress: [{ label: 'Pain <= 2/10', met: true }],
      });
      const handleClose = vi.fn();

      render(
        <RehabLoggerModal
          isOpen={true}
          onClose={handleClose}
          todayData={mockTodayData}
          onSubmitLog={handleSubmit}
        />
      );

      expect(screen.getByText('McGill Curl-up')).toBeDefined();
      expect(screen.getByText('Bird-Dog Hold')).toBeDefined();
      expect(screen.getByText(/3 sets/)).toBeDefined();

      const saveBtn = screen.getByText('Save Rehab Log');
      fireEvent.click(saveBtn);

      expect(handleSubmit).toHaveBeenCalledTimes(1);
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          painBefore: 2,
          painAfter: 2,
          completedItems: expect.arrayContaining([
            expect.objectContaining({ exerciseId: 'ex-1', done: true }),
            expect.objectContaining({ exerciseId: 'ex-2', done: true }),
          ]),
        })
      );
    });

    it('displays safety step-back notice if engine triggers automatic step back', async () => {
      const handleSubmit = vi.fn().mockResolvedValue({
        id: 'log-2',
        stepBack: true,
        message: 'Pain exceeded threshold in consecutive sessions.',
        criteriaProgress: [],
      });

      render(
        <RehabLoggerModal
          isOpen={true}
          onClose={vi.fn()}
          todayData={mockTodayData}
          onSubmitLog={handleSubmit}
        />
      );

      const saveBtn = screen.getByText('Save Rehab Log');
      fireEvent.click(saveBtn);

      // Wait for resolved view
      const stepBackAlert = await screen.findByText('Safety Step-Back Activated (Algorithm 5.2)');
      expect(stepBackAlert).toBeDefined();
      expect(screen.getByText(/Pain exceeded threshold in consecutive sessions/)).toBeDefined();
    });
  });
});
