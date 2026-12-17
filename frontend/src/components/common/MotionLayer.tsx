/**
 * MotionLayer - global, delegated motion behaviors.
 *
 * VELOCITY TILT: a glass sheet leans toward the pointer and inherits its
 * velocity, then springs home when the pointer leaves. One document-level
 * listener serves every target, so no component pays for its own handlers:
 * `[data-tilt]` is the explicit opt-in, and the stat strip plus interactive
 * cards get it by default. Rotation is written as CSS variables so the
 * browser only ever composites a transform.
 *
 * Gating: fine pointers only (a touch has no hover to tilt with), and no
 * tilt at all under prefers-reduced-motion - the element stays flat.
 */
import { useEffect } from 'react';

const TILT_TARGET = '[data-tilt], .stat-grid, .card.row-hover';
const MAX_DEG = 1.8;

export function MotionLayer() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || reduced.matches) return;

    let el: HTMLElement | null = null;
    let lastX = 0;
    let lastY = 0;

    const reset = () => {
      if (!el) return;
      el.classList.remove('is-tilting');
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
      el = null;
    };

    const onMove = (e: PointerEvent) => {
      const target = (e.target as Element | null)?.closest?.(TILT_TARGET) as HTMLElement | null;
      if (el && target !== el) reset();
      if (!target) return;

      const r = target.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (!target.hasAttribute('data-tilt')) target.setAttribute('data-tilt', '');

      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      const vx = lastX ? e.clientX - lastX : 0;
      const vy = lastY ? e.clientY - lastY : 0;
      lastX = e.clientX;
      lastY = e.clientY;

      const clamp = (v: number) => Math.max(-MAX_DEG, Math.min(MAX_DEG, v));
      // Lean toward the pointer, plus a small push from its velocity.
      const degX = clamp(-ny * MAX_DEG * 1.6 - vy * 0.05);
      const degY = clamp(nx * MAX_DEG * 1.6 + vx * 0.05);

      el = target;
      target.classList.add('is-tilting');
      target.style.setProperty('--tilt-x', `${degX.toFixed(2)}deg`);
      target.style.setProperty('--tilt-y', `${degY.toFixed(2)}deg`);
    };

    const onScroll = () => reset();

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('blur', reset);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions);
      window.removeEventListener('blur', reset);
      reset();
    };
  }, []);

  return null;
}
