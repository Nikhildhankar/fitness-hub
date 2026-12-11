/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

import DataExportCard from '../src/components/DataExportCard.jsx';
import AccountDeletionModal from '../src/components/AccountDeletionModal.jsx';
import ReminderSettingsCard from '../src/components/ReminderSettingsCard.jsx';
import CsvImportModal from '../src/components/CsvImportModal.jsx';

describe('Account, Reminders & CSV Import UI Components (PROG-05, PLAT-04, PLAT-07)', () => {
  describe('DataExportCard', () => {
    it('renders initial request button and triggers export API', async () => {
      const mockJob = {
        id: 'job-1234',
        kind: 'export',
        status: 'done',
        downloadUrl: 'http://localhost:3000/download.zip',
        expiresAt: new Date(Date.now() + 86400000).toISOString()
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockJob
      });

      const onExportRequested = vi.fn();
      render(<DataExportCard onExportRequested={onExportRequested} />);

      expect(screen.getByText(/Export Your Data/i)).toBeDefined();
      const exportBtn = screen.getByRole('button', { name: /Request Data Export/i });
      fireEvent.click(exportBtn);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/v1/me/export', expect.anything());
        expect(screen.getByText(/Download ZIP Archive/i)).toBeDefined();
        expect(onExportRequested).toHaveBeenCalledWith(mockJob);
      });
    });
  });

  describe('AccountDeletionModal', () => {
    it('renders deletion form, handles submission, and allows cancellation', async () => {
      const onClose = vi.fn();
      const onDeletionUpdated = vi.fn();

      const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ deletionScheduledFor: futureDate })
      });

      const { rerender } = render(
        <AccountDeletionModal
          isOpen={true}
          totpEnabled={false}
          onClose={onClose}
          onDeletionUpdated={onDeletionUpdated}
        />
      );

      expect(screen.getByText(/7-Day Grace Window & Crypto-Shredding/i)).toBeDefined();
      const pwdInput = screen.getByPlaceholderText(/Enter your current password/i);
      fireEvent.change(pwdInput, { target: { value: 'MySecretPassword123!' } });

      const submitBtn = screen.getByRole('button', { name: /Schedule Account Deletion/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/v1/me', expect.anything());
        expect(screen.getByText(/Deletion Grace Window Active/i)).toBeDefined();
        expect(screen.getByRole('button', { name: /Cancel Deletion Request/i })).toBeDefined();
      });

      // Test cancel button
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 204
      });

      const cancelBtn = screen.getByRole('button', { name: /Cancel Deletion Request/i });
      fireEvent.click(cancelBtn);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/v1/me/deletion/cancel', expect.anything());
        expect(onDeletionUpdated).toHaveBeenCalledWith(null);
      });
    });
  });

  describe('ReminderSettingsCard', () => {
    it('renders reminder options, toggles days, and saves preferences', async () => {
      const initialSettings = [
        {
          kind: 'workout',
          enabled: true,
          weekdays: [1, 3, 5],
          atLocal: '08:00',
          quietStart: '22:00',
          quietEnd: '07:00',
          channel: 'email'
        }
      ];

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => initialSettings
      });

      const onSaved = vi.fn();
      render(<ReminderSettingsCard initialSettings={initialSettings} onSaved={onSaved} />);

      expect(screen.getByText(/Reminder & Notification Preferences/i)).toBeDefined();
      expect(screen.getByText(/Workout Reminders/i)).toBeDefined();

      const saveBtn = screen.getByRole('button', { name: /Save Preferences/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/v1/reminders',
          expect.objectContaining({
            method: 'PUT'
          })
        );
        expect(screen.getByText(/Reminder settings saved successfully/i)).toBeDefined();
        expect(onSaved).toHaveBeenCalledWith(initialSettings);
      });
    });
  });

  describe('CsvImportModal', () => {
    it('handles file preview and triggers commit', async () => {
      const mockPreview = {
        id: 'preview-456',
        rows: 5,
        valid: 4,
        errors: [{ row: 3, issue: 'Invalid reps (must be integer >= 0)' }]
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockPreview
      });

      const onImportCommitted = vi.fn();
      render(
        <CsvImportModal isOpen={true} onClose={vi.fn()} onImportCommitted={onImportCommitted} />
      );

      expect(screen.getByText(/Import Workouts from CSV/i)).toBeDefined();

      const fileInput = document.querySelector('input[type="file"]');
      const fakeFile = new File(
        ['date,exercise_name,set_number,weight_kg,reps\n2026-10-15,Bench,1,80,8'],
        'workouts.csv',
        {
          type: 'text/csv'
        }
      );

      fireEvent.change(fileInput, { target: { files: [fakeFile] } });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/v1/imports/workouts', expect.anything());
        expect(screen.getByText('Total Rows')).toBeDefined();
        expect(screen.getByText('Valid Sets')).toBeDefined();
        expect(screen.getByText(/Row 3/i)).toBeDefined();
        expect(screen.getByText(/Invalid reps/i)).toBeDefined();
      });

      // Now commit
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'preview-456', status: 'done' })
      });

      const commitBtn = screen.getByRole('button', { name: /Commit Import \(4 sets\)/i });
      fireEvent.click(commitBtn);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/v1/imports/workouts/preview-456/commit',
          expect.anything()
        );
        expect(screen.getByText(/Import Completed!/i)).toBeDefined();
        expect(onImportCommitted).toHaveBeenCalledWith(mockPreview);
      });
    });
  });
});
