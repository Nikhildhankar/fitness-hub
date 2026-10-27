/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

import FlareUpModal from '../src/components/rehab/FlareUpModal.jsx';
import ClinicianProtocolModal from '../src/components/rehab/ClinicianProtocolModal.jsx';
import ReturnLadderCard from '../src/components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from '../src/components/rehab/SymptomTrendTimeline.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Rehab Frontend Components: Flare-Up, Clinician Protocol, Return Ladder & Symptoms', () => {
  describe('FlareUpModal (REHAB-05, REHAB-07)', () => {
    const mockPlan = {
      id: 'plan-uuid-1',
      injuryId: 'injury-uuid-1',
      state: 'phase_2',
    };

    it('renders triage options and triggers onSubmitFlareUp on confirm', async () => {
      const handleSubmit = vi.fn().mockResolvedValue({
        plan: { state: 'phase_1' },
        stepBack: { from: 'phase-2', to: 'phase-1' },
        guidance: 'Volume reduced by 50%',
        careCriteria: ['Rest 24-48 hours'],
        volumeHalved: true,
        redFlagTriggered: false,
      });

      render(
        <FlareUpModal
          isOpen={true}
          onClose={vi.fn()}
          plan={mockPlan}
          onSubmitFlareUp={handleSubmit}
        />
      );

      expect(screen.getByText('Report Acute Flare-Up')).toBeDefined();
      expect(screen.getByText(/50%/)).toBeDefined();

      // Toggle a trigger
      const loadBtn = screen.getByText('Training Load / Volume');
      fireEvent.click(loadBtn);

      // Confirm flare-up
      const confirmBtn = screen.getByText('Confirm Flare-Up');
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            injuryId: 'injury-uuid-1',
            suspectedTriggers: ['load'],
            redFlagsReported: false,
          })
        );
      });

      // Verifies result view
      await waitFor(() => {
        expect(screen.getByText('Flare-Up Plan Activated')).toBeDefined();
        expect(screen.getByText(/Halved \(50% reduction\)/)).toBeDefined();
      });
    });

    it('displays urgent care guidance and hotline numbers when red flag triggered', async () => {
      const handleSubmit = vi.fn().mockResolvedValue({
        plan: { state: 'needs_review' },
        stepBack: null,
        guidance: 'EMERGENCY WARNING: Seek emergency evaluation.',
        careCriteria: ['Seek emergency care immediately.'],
        volumeHalved: true,
        redFlagTriggered: true,
      });

      render(
        <FlareUpModal
          isOpen={true}
          onClose={vi.fn()}
          plan={mockPlan}
          onSubmitFlareUp={handleSubmit}
        />
      );

      // Check red flags checkbox
      const redFlagCheckbox = screen.getByRole('checkbox');
      fireEvent.click(redFlagCheckbox);

      const confirmBtn = screen.getByText('Confirm Flare-Up');
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('URGENT MEDICAL NOTICE (Red Flag)')).toBeDefined();
        expect(screen.getByText(/112/)).toBeDefined();
        expect(screen.getByText(/108/)).toBeDefined();
      });
    });
  });

  describe('ClinicianProtocolModal (REHAB-11)', () => {
    it('displays inviolability notice and submits encrypted protocol payload', async () => {
      const handleSubmit = vi.fn().mockResolvedValue({ id: 'new-plan-id' });
      const handleClose = vi.fn();

      render(
        <ClinicianProtocolModal
          isOpen={true}
          onClose={handleClose}
          injury={{ id: 'inj-1', area: 'shoulder_r' }}
          onSubmit={handleSubmit}
        />
      );

      expect(screen.getByText('Add Clinician-Prescribed Protocol')).toBeDefined();
      expect(screen.getByText(/Strict Clinician Protection/)).toBeDefined();
      expect(screen.getByText(/read-only and inviolable/)).toBeDefined();

      // Fill form
      const nameInput = screen.getByPlaceholderText(/Dr\. Sarah Chen/);
      const textInput = screen.getByPlaceholderText(/Enter exact exercises/);

      fireEvent.change(nameInput, { target: { value: 'Dr. John Doe, PT' } });
      fireEvent.change(textInput, { target: { value: 'Strict isometric external rotation 3x10s' } });

      const saveBtn = screen.getByText('Save Inviolable Protocol');
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith({
          injuryId: 'inj-1',
          clinicianName: 'Dr. John Doe, PT',
          protocolText: 'Strict isometric external rotation 3x10s',
          currentStage: undefined,
        });
        expect(handleClose).toHaveBeenCalled();
      });
    });
  });

  describe('ReturnLadderCard (REHAB-14)', () => {
    const mockStages = [
      {
        id: 'stage-1',
        position: 1,
        name: 'Bodyweight Squats & Walking',
        enteredBy: 'clinician_via_user',
        criteria: [{ label: 'Pain <= 2/10 during 20 squats' }],
        confirmedAt: '2026-10-15T10:00:00Z',
      },
      {
        id: 'stage-2',
        position: 2,
        name: 'Goblet Squats & Jogging',
        enteredBy: 'user',
        criteria: [{ label: '12kg Goblet Squat x 10 reps' }],
        confirmedAt: null,
      },
    ];

    it('renders ladder stages, criteria, confirmation badges, and triggers confirmation', async () => {
      const handleConfirm = vi.fn().mockResolvedValue({});
      const handleAdd = vi.fn().mockResolvedValue({});

      render(
        <ReturnLadderCard
          stages={mockStages}
          onConfirmStage={handleConfirm}
          onAddStage={handleAdd}
        />
      );

      expect(screen.getByText('Return-to-Sport Ladder')).toBeDefined();
      expect(screen.getByText('Bodyweight Squats & Walking')).toBeDefined();
      expect(screen.getByText(/Confirmed on 2026-10-15/)).toBeDefined();
      expect(screen.getByText('Goblet Squats & Jogging')).toBeDefined();

      // Click confirm on Stage 2
      const confirmBtn = screen.getByText('Confirm Stage Met');
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(handleConfirm).toHaveBeenCalledWith('stage-2');
      });
    });

    it('opens add stage modal and submits new milestone', async () => {
      const handleAdd = vi.fn().mockResolvedValue({});

      render(
        <ReturnLadderCard
          stages={mockStages}
          onConfirmStage={vi.fn()}
          onAddStage={handleAdd}
        />
      );

      const addBtn = screen.getByText('+ Add Return Stage');
      fireEvent.click(addBtn);

      expect(screen.getByText('Add Return Stage')).toBeDefined();

      const nameInput = screen.getByPlaceholderText(/Bodyweight squats/);
      fireEvent.change(nameInput, { target: { value: 'Barbell Back Squat at 50% 1RM' } });

      const critInput = screen.getByPlaceholderText(/Criterion #1/);
      fireEvent.change(critInput, { target: { value: '5 reps with zero knee valgus' } });

      const saveBtn = screen.getByText('Save Stage');
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(handleAdd).toHaveBeenCalledWith(
          expect.objectContaining({
            position: 3,
            name: 'Barbell Back Squat at 50% 1RM',
            criteria: [{ label: '5 reps with zero knee valgus' }],
            enteredBy: 'user',
          })
        );
      });
    });
  });

  describe('SymptomTrendTimeline (REHAB-09)', () => {
    const mockTimeline = [
      {
        id: 'log-1',
        type: 'rehab_log',
        date: '2026-10-20',
        painBefore: 4,
        painAfter: 2,
        painChange: -2,
        completedItemsCount: 3,
        note: 'Felt good afterwards',
      },
      {
        id: 'flare-1',
        type: 'flare_up',
        date: '2026-10-22',
        suspectedTriggers: ['load'],
        note: 'Pain after heavy overhead press',
      },
    ];

    it('renders timeline items and mandatory disclaimer without recovery percentage', () => {
      const { container } = render(
        <SymptomTrendTimeline
          timeline={mockTimeline}
        />
      );

      // Mandatory medical disclaimer
      expect(
        screen.getByText(
          /Tracking personal functional trends only\. Does not constitute medical diagnosis or clinical recovery percentage\./
        )
      ).toBeDefined();

      // Rehab session logged
      expect(screen.getByText('Rehab Session Logged')).toBeDefined();
      expect(screen.getByText('4/10')).toBeDefined();
      expect(screen.getByText('2/10')).toBeDefined();
      expect(screen.getByText('-2')).toBeDefined();

      // Flare-up logged
      expect(screen.getByText('Flare-Up')).toBeDefined();
      expect(screen.getByText('load')).toBeDefined();

      // Zero recovery percentages in DOM (e.g. 75% recovered)
      expect(container.textContent).not.toMatch(/\d+%\s*recover(ed|y)/i);
      expect(container.textContent).not.toMatch(/recovery:\s*\d+%/i);
    });
  });
});
