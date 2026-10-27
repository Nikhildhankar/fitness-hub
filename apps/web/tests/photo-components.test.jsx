/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

import { PhotoCaptureModal } from '../src/components/PhotoCaptureModal.jsx';
import { PhotoCompareModal } from '../src/components/PhotoCompareModal.jsx';
import { PhotoTimeline } from '../src/components/PhotoTimeline.jsx';

describe('Photo Capture, Compare & Timeline Components (PROG-02, PROG-03)', () => {
  describe('PhotoCaptureModal', () => {
    it('renders with angle selectors, pose outline guide, and privacy notice', () => {
      render(
        <PhotoCaptureModal
          isOpen={true}
          weekStart="2026-10-12"
          onUploadPhoto={vi.fn()}
          onClose={vi.fn()}
        />
      );

      expect(screen.getByText(/Private Progress Photo/i)).toBeDefined();
      expect(screen.getByText(/FRONT View — Week of 2026-10-12/i)).toBeDefined();
      expect(screen.getByText(/Privacy Guarantee \(SECURITY S-52, S-21\)/i)).toBeDefined();

      // Switch to Side angle
      const sideBtn = screen.getByRole('button', { name: 'Side' });
      fireEvent.click(sideBtn);

      expect(screen.getByText(/SIDE View — Week of 2026-10-12/i)).toBeDefined();
    });
  });

  describe('PhotoCompareModal', () => {
    const mockCompareData = {
      a: {
        weekStart: '2026-10-05',
        photos: [{ id: 'p1', angle: 'front' }]
      },
      b: {
        weekStart: '2026-10-19',
        photos: [{ id: 'p2', angle: 'front' }]
      },
      notes: {
        a: 'Initial check-in',
        b: 'Two weeks later'
      }
    };

    it('renders side-by-side mode and toggles view modes (slider, overlay)', () => {
      render(
        <PhotoCompareModal
          isOpen={true}
          compareData={mockCompareData}
          getPhotoUrl={vi.fn().mockResolvedValue('http://localhost:3000/mock.webp')}
          onClose={vi.fn()}
        />
      );

      expect(screen.getByText(/Week 2026-10-05 vs Week 2026-10-19/i)).toBeDefined();
      expect(screen.getByText('Week 2026-10-05 (Before)')).toBeDefined();
      expect(screen.getByText('Week 2026-10-19 (After)')).toBeDefined();

      // Switch to Split Slider mode
      fireEvent.click(screen.getByRole('button', { name: 'Split Slider' }));
      expect(screen.getByRole('slider')).toBeDefined();

      // Switch to Pose Overlay mode
      fireEvent.click(screen.getByRole('button', { name: 'Pose Overlay' }));
      expect(screen.getByText('Ghost Opacity:')).toBeDefined();
    });
  });

  describe('PhotoTimeline', () => {
    const mockPhotos = [
      { id: '1', weekStart: '2026-10-12', angle: 'front' },
      { id: '2', weekStart: '2026-10-12', angle: 'side' },
      { id: '3', weekStart: '2026-10-19', angle: 'front' }
    ];

    it('renders weekly cards and allows selecting weeks to compare', () => {
      const handleCompare = vi.fn();

      render(
        <PhotoTimeline
          photos={mockPhotos}
          onSelectCompare={handleCompare}
          onAddPhoto={vi.fn()}
          onDeletePhoto={vi.fn()}
          onDeleteWeek={vi.fn()}
        />
      );

      expect(screen.getByText('Progress Photo Timeline')).toBeDefined();
      expect(screen.getByText('Week of 2026-10-19')).toBeDefined();
      expect(screen.getByText('Week of 2026-10-12')).toBeDefined();

      // Select both weeks
      const selectBtns = screen.getAllByRole('button', { name: /Select to Compare/i });
      fireEvent.click(selectBtns[0]);
      fireEvent.click(selectBtns[1]);

      // Click top action Compare button
      const compareBtn = screen.getByRole('button', { name: /🔍 Compare/i });
      fireEvent.click(compareBtn);

      expect(handleCompare).toHaveBeenCalledTimes(1);
      expect(handleCompare).toHaveBeenCalledWith('2026-10-12', '2026-10-19');
    });
  });
});
