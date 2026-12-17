/**
 * Shared animation helpers.
 *
 * Reveal is intentionally static: product screens settle once per route in
 * the shell, so content must not re-animate inside an already-settled page.
 * CountUp carries the one numeric transition the app allows itself: when a
 * stat's value changes (data arriving), the number rolls to its new value
 * on tabular figures instead of snapping.
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  style?: CSSProperties;
}

export function Reveal({ children, className = '', style }: RevealProps) {
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

interface CountUpProps {
  value: number;
  duration?: number;
  suffix?: string;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function CountUp({ value, duration = 520, suffix = '' }: CountUpProps) {
  const [display, setDisplay] = useState(value);
  /** Last painted value: an interrupted roll resumes from where it is, never from the old total. */
  const painted = useRef(value);

  useEffect(() => {
    const start = painted.current;
    if (start === value) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      painted.current = value;
      setDisplay(value);
      return;
    }

    let raf = 0;
    const t0 = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const next = Math.round(start + (value - start) * easeOutCubic(t));
      painted.current = next;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <>
      {display.toLocaleString('en-IN')}
      {suffix}
    </>
  );
}
