/**
 * Compatibility wrappers for older screen layouts.
 * Both are intentionally static: product screens should not animate page loads.
 */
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

export function CountUp({ value, suffix = '' }: CountUpProps) {
  return (
    <>
      {value.toLocaleString('en-IN')}
      {suffix}
    </>
  );
}
