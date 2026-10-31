/** @vitest-environment jsdom */
import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import {
  useReducedMotion,
  Reveal,
  Stagger,
  CountUp,
  useReplayClass
} from '../src/lib/animations.jsx';
import { PainButtonModal } from '../src/components/PainButtonModal.jsx';
import FlareUpModal from '../src/components/rehab/FlareUpModal.jsx';

describe('Animation Primitives & Accessibility (animations.jsx)', () => {
  let originalMatchMedia;

  beforeEach(() => {
    originalMatchMedia = window.matchMedia;
  });

  afterEach(() => {
    cleanup();
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  describe('useReducedMotion()', () => {
    it('returns false by default when prefers-reduced-motion is not set', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      function TestComp() {
        const reduced = useReducedMotion();
        return <div data-testid="reduced-state">{reduced ? 'reduced' : 'normal'}</div>;
      }

      render(<TestComp />);
      expect(screen.getByTestId('reduced-state').textContent).toBe('normal');
    });

    it('returns true when prefers-reduced-motion is active', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      function TestComp() {
        const reduced = useReducedMotion();
        return <div data-testid="reduced-state">{reduced ? 'reduced' : 'normal'}</div>;
      }

      render(<TestComp />);
      expect(screen.getByTestId('reduced-state').textContent).toBe('reduced');
    });
  });

  describe('<Reveal />', () => {
    it('renders child element and adds is-in when IntersectionObserver is not supported', () => {
      const origIO = window.IntersectionObserver;
      delete window.IntersectionObserver;

      render(
        <Reveal data-testid="reveal-el">
          <span>Revealed Content</span>
        </Reveal>
      );

      const el = screen.getByTestId('reveal-el');
      expect(el.className).toContain('fh-reveal');
      expect(el.className).toContain('is-in');
      expect(screen.getByText('Revealed Content')).toBeDefined();

      window.IntersectionObserver = origIO;
    });

    it('observes element and adds is-in when IntersectionObserver triggers', () => {
      let observerCallback;
      window.IntersectionObserver = vi.fn().mockImplementation((callback) => {
        observerCallback = callback;
        return {
          observe: vi.fn(),
          disconnect: vi.fn(),
        };
      });

      render(
        <Reveal data-testid="reveal-el">
          <span>Observed Content</span>
        </Reveal>
      );

      const el = screen.getByTestId('reveal-el');
      expect(el.className).toContain('fh-reveal');

      act(() => {
        observerCallback([{ isIntersecting: true }]);
      });

      expect(el.className).toContain('is-in');
    });
  });

  describe('<Stagger />', () => {
    it('assigns sequential --i CSS variable up to 12 across direct children', () => {
      render(
        <Stagger data-testid="stagger-parent">
          <div data-testid="item-0">Item 0</div>
          <div data-testid="item-1">Item 1</div>
          <div data-testid="item-2">Item 2</div>
        </Stagger>
      );

      const parent = screen.getByTestId('stagger-parent');
      expect(parent.className).toContain('fh-stagger');

      expect(screen.getByTestId('item-0').style.getPropertyValue('--i')).toBe('0');
      expect(screen.getByTestId('item-1').style.getPropertyValue('--i')).toBe('1');
      expect(screen.getByTestId('item-2').style.getPropertyValue('--i')).toBe('2');
    });
  });

  describe('<CountUp />', () => {
    it('displays target value immediately when prefers-reduced-motion is active', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      render(
        <span data-testid="count-target">
          <CountUp value={1420} />
        </span>
      );

      expect(screen.getByTestId('count-target').textContent).toBe('1,420');
    });

    it('formats values correctly with custom formatter', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      render(
        <span data-testid="custom-format">
          <CountUp value={82.4} format={(n) => `${n.toFixed(1)} kg`} />
        </span>
      );

      expect(screen.getByTestId('custom-format').textContent).toBe('82.4 kg');
    });

    it('safely renders fallback dash without throwing TypeError when value is null or undefined', () => {
      render(
        <div>
          <span data-testid="null-format">
            <CountUp value={null} format={(n) => `${n.toFixed(1)} kg`} />
          </span>
          <span data-testid="undefined-format">
            <CountUp value={undefined} format={(n) => `${n.toFixed(1)} kg`} />
          </span>
        </div>
      );

      expect(screen.getByTestId('null-format').textContent).toBe('—');
      expect(screen.getByTestId('undefined-format').textContent).toBe('—');
    });
  });

  describe('useReplayClass()', () => {
    it('applies animation class to referenced element on trigger update', () => {
      function TriggerComp() {
        const [trigger, setTrigger] = useState(null);
        const ref = useReplayClass(trigger, 'fh-check-pop');
        return (
          <div>
            <span ref={ref} data-testid="replay-el">Check</span>
            <button onClick={() => setTrigger(Date.now())}>Trigger</button>
          </div>
        );
      }

      render(<TriggerComp />);
      const el = screen.getByTestId('replay-el');
      expect(el.className).not.toContain('fh-check-pop');

      act(() => {
        screen.getByText('Trigger').click();
      });

      expect(el.className).toContain('fh-check-pop');
    });
  });

  describe('Safety Stillness Invariant (Rule 3)', () => {
    it('ensures Emergency Pain Button trigger has .fh-still applied', () => {
      render(<PainButtonModal />);
      const painBtn = screen.getByTestId('pain-button');
      expect(painBtn.className).toContain('fh-still');
    });

    it('ensures FlareUpModal red-flag screening has .fh-still applied', () => {
      const { container } = render(
        <FlareUpModal
          isOpen={true}
          onClose={() => {}}
          plan={{ injuryId: 'inj-1' }}
        />
      );
      const redFlagContainers = container.querySelectorAll('.fh-still');
      expect(redFlagContainers.length).toBeGreaterThan(0);
    });
  });
});
