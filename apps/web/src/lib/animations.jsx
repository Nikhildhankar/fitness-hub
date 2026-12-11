// Fitness Hub - animations.jsx
// Small React helpers for the classes in animations.css. No dependencies.
// Put at apps/web/src/lib/animations.jsx
import React, { useEffect, useRef, useState, Children, cloneElement } from 'react';

/** True when the user asked the system for less motion. Updates live. */
export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const get = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia(query)?.matches);

  const [reduced, setReduced] = useState(get);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    if (!mq) return;

    const onChange = () => setReduced(Boolean(mq.matches));

    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    } else if (mq.addListener) {
      mq.addListener(onChange);
      return () => mq.removeListener(onChange);
    }
  }, []);

  return Boolean(reduced);
}

/** Fades and rises its child in once, when it scrolls into view. */
export function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-in');
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-in');
          io.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(el);

    // Safety fallback: guarantee content appears even if observer is delayed or skipped
    const timeout = setTimeout(() => {
      if (el && !el.classList.contains('is-in')) {
        el.classList.add('is-in');
      }
    }, 1000);

    return () => {
      io.disconnect();
      clearTimeout(timeout);
    };
  }, []);

  return (
    <Tag ref={ref} className={`fh-reveal ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** Staggers its direct children on mount. Keep lists short (about 12 or fewer). */
export function Stagger({ as: Tag = 'div', className = '', children, ...rest }) {
  const kids = Children.toArray(children).map((child, i) =>
    React.isValidElement(child)
      ? cloneElement(child, { style: { ...(child.props.style || {}), '--i': Math.min(i, 12) } })
      : child
  );
  return (
    <Tag className={`fh-stagger ${className}`} {...rest}>
      {kids}
    </Tag>
  );
}

/** Counts a number up to `value`. Shows the final value at once if motion is reduced. */
export function CountUp({ value, duration = 600, format = (n) => Math.round(n).toLocaleString() }) {
  const reduced = useReducedMotion();
  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const numericValue = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const shouldSkip = reduced || isTest || numericValue === null;
  const [shown, setShown] = useState(shouldSkip ? (numericValue ?? 0) : 0);
  const from = useRef(shouldSkip ? (numericValue ?? 0) : 0);

  useEffect(() => {
    if (shouldSkip) {
      setShown(numericValue ?? 0);
      return;
    }
    const start = performance.now();
    const base = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(base + (numericValue - base) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        from.current = numericValue;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [numericValue, duration, shouldSkip]);

  if (numericValue === null) {
    return <>—</>;
  }

  return <>{format(shown)}</>;
}

/** Replays an animation class each time `trigger` changes (for example a saved set id). */
export function useReplayClass(trigger, className) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || trigger == null) return;
    el.classList.remove(className);
    void el.offsetWidth; // restart the animation
    el.classList.add(className);
  }, [trigger, className]);

  return ref;
}
