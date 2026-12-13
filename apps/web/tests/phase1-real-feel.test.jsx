// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BodyMap from '../src/components/BodyMap.jsx';
import PublicContentPage from '../src/pages/PublicContentPage.jsx';
import { RouterProvider } from '../src/router/Router.jsx';

describe('Phase 1 Real Feel UI', () => {
  it('BodyMap toggles view and selects/clears body regions with keyboard & click', () => {
    const onSelect = vi.fn();
    render(<BodyMap selectedRegion={null} onSelectRegion={onSelect} />);

    const shoulderBtn = screen.getByRole('button', { name: 'Filter by Shoulder' });
    fireEvent.click(shoulderBtn);
    expect(onSelect).toHaveBeenCalledWith('shoulder');

    const backViewBtn = screen.getByRole('button', { name: 'Back View' });
    fireEvent.click(backViewBtn);
    const lowerBackSvgBtn = screen.getByRole('button', { name: 'Filter by Lower Back' });
    fireEvent.keyDown(lowerBackSvgBtn, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('lower_back');
  });

  it('PublicContentPage renders About and Changelog trust pages', () => {
    const { rerender } = render(
      <RouterProvider>
        <PublicContentPage pageType="about" />
      </RouterProvider>
    );
    expect(screen.getByText('Deterministic, Injury-Aware Training')).toBeTruthy();
    expect(screen.getByText('security@fitnesshub.app')).toBeTruthy();

    rerender(
      <RouterProvider>
        <PublicContentPage pageType="changelog" />
      </RouterProvider>
    );
    expect(screen.getByRole('heading', { name: 'Changelog' })).toBeTruthy();
  });
});
