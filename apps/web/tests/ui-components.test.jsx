/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
import { FastSetLogger } from '../src/components/FastSetLogger.jsx';
import { RestTimer } from '../src/components/RestTimer.jsx';
import { PlateCalculator } from '../src/components/PlateCalculator.jsx';
import { PainButtonModal } from '../src/components/PainButtonModal.jsx';

describe('Workout UI Components (WORK-07, WORK-08, WORK-09)', () => {
  describe('FastSetLogger Component', () => {
    it('renders with prefilled previous set and logs on click', () => {
      const handleLog = vi.fn();
      const previousSet = { weightKg: 80, reps: 8, rpe: 8, isWarmup: false };

      render(
        <FastSetLogger
          exerciseName="Barbell Back Squat"
          previousSet={previousSet}
          onLogSet={handleLog}
        />
      );

      expect(screen.getByText('Barbell Back Squat')).toBeDefined();
      expect(screen.getByDisplayValue('80')).toBeDefined();
      expect(screen.getByDisplayValue('8')).toBeDefined();

      // Click "Repeat Set" button
      const repeatBtn = screen.getByText(/Repeat Set/i);
      fireEvent.click(repeatBtn);

      expect(handleLog).toHaveBeenCalledTimes(1);
      expect(handleLog).toHaveBeenCalledWith({
        weightKg: 80,
        reps: 8,
        rpe: 8,
        isWarmup: false,
      });
    });

    it('modifies weight and reps via steppers', () => {
      const handleLog = vi.fn();
      render(
        <FastSetLogger
          exerciseName="Overhead Press"
          previousSet={{ weightKg: 40, reps: 10 }}
          onLogSet={handleLog}
        />
      );

      const incWeight = screen.getByRole('button', { name: 'Increase weight' });
      fireEvent.click(incWeight); // 40 -> 42.5

      const incReps = screen.getByRole('button', { name: 'Increase reps' });
      fireEvent.click(incReps); // 10 -> 11

      const logBtn = screen.getByRole('button', { name: 'Log Set' });
      fireEvent.click(logBtn);

      expect(handleLog).toHaveBeenCalledWith(
        expect.objectContaining({
          weightKg: 42.5,
          reps: 11,
        })
      );
    });
  });

  describe('RestTimer Component', () => {
    it('renders initial duration and updates on preset selection', () => {
      render(<RestTimer initialSeconds={90} />);

      const display = screen.getByTestId('timer-display');
      expect(display.textContent).toBe('1:30');

      // Click 60s preset
      const preset60 = screen.getByRole('button', { name: '60s' });
      fireEvent.click(preset60);

      expect(display.textContent).toBe('1:00');
    });

    it('adjusts time with +30s and -30s controls', () => {
      render(<RestTimer initialSeconds={60} />);

      const display = screen.getByTestId('timer-display');
      expect(display.textContent).toBe('1:00');

      const addBtn = screen.getByRole('button', { name: 'Add 30 seconds' });
      fireEvent.click(addBtn);
      expect(display.textContent).toBe('1:30');

      const subBtn = screen.getByRole('button', { name: 'Subtract 30 seconds' });
      fireEvent.click(subBtn);
      expect(display.textContent).toBe('1:00');
    });
  });

  describe('PlateCalculator Component', () => {
    it('calculates loaded plates for 100kg target on 20kg bar', () => {
      render(<PlateCalculator initialWeight={100} />);

      expect(screen.getByText('Plate Calculator')).toBeDefined();
      expect(screen.getByText(/Total Loaded:/i)).toBeDefined();
      // Should show 25kg and 15kg or plates
      expect(screen.getByText(/Each Side Loading:/i)).toBeDefined();
    });

    it('switches between 20kg and 15kg barbell', () => {
      render(<PlateCalculator initialWeight={75} />);

      const bar15Btn = screen.getByRole('button', { name: '15kg Bar' });
      fireEvent.click(bar15Btn);

      expect(screen.getByText(/Bar: 15kg/i)).toBeDefined();
    });
  });

  describe('PainButtonModal Component', () => {
    it('triggers emergency pause and opens modal on pain button click', () => {
      const handlePause = vi.fn();
      const handleSubmit = vi.fn();

      render(
        <PainButtonModal
          onEmergencyPause={handlePause}
          onSubmitReport={handleSubmit}
          activeExerciseId="ex-123"
        />
      );

      const painBtn = screen.getByTestId('pain-button');
      fireEvent.click(painBtn);

      // Verify immediate emergency pause
      expect(handlePause).toHaveBeenCalledTimes(1);

      // Verify modal is open
      expect(screen.getByText(/Pain Triage \(Workout Paused\)/i)).toBeDefined();

      // Submit safety guidance evaluation
      const submitBtn = screen.getByRole('button', { name: 'Get Safety Guidance' });
      fireEvent.click(submitBtn);

      expect(handleSubmit).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Guidance:/i)).toBeDefined();
    });
  });
});
