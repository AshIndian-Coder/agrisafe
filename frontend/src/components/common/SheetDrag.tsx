/**
 * SheetDrag - swipe-to-dismiss for the mobile sheet modal.
 *
 * On narrow screens `.modal` becomes a bottom sheet. This listens for a
 * drag that starts on the sheet header and drives the sheet directly:
 *
 * - TRACK phase (pointer down): the sheet follows the finger 1:1 via
 *   direct transform writes - no spring, no transition, no React state.
 *   Dragging up rubber-bands at 0.2x so the edge feels like resistance,
 *   not a wall. The backdrop opacity is derived from drag progress, so
 *   the two can never drift apart mid-gesture.
 * - RELEASE phase: physics finishes it. Dismiss on distance (>40% of the
 *   sheet) OR velocity (a downward flick faster than 500px/s), seeded by
 *   the release velocity. Below both thresholds it snaps back fast.
 * - Interruptible throughout: grabbing again mid-snap-back retargets from
 *   the live position, because every write starts from the pointer.
 *
 * Dismissal reuses each modal's own backdrop click handler (the existing
 * close path), so no component changes are needed. If a handler ignores
 * the click (e.g. a PIN verification in flight), the sheet is restored.
 *
 * Desktop keeps the centred modal and its spring entrance untouched.
 * Reduced motion: no slide-out - the close is immediate, snap-back is loud.
 */
import { useEffect } from 'react';

const DRAG_THRESHOLD = 8; // px before a press becomes a drag
const DISMISS_PROJECTED_RATIO = 0.5;
const DISMISS_VELOCITY = 700; // px/s downward
const DECELERATION = 0.998; // matches a natural scroll's decay

/** Where a flick is heading, exactly like scroll deceleration. */
const project = (velocity: number) => ((velocity / 1000) * DECELERATION) / (1 - DECELERATION);

/**
 * Apple's rubber band: resistance grows with the overshoot, so the edge
 * feels elastic instead of like a wall.
 */
const rubberband = (overshoot: number, dimension: number, constant = 0.55) =>
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));

export function SheetDrag() {
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 640px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let modal: HTMLElement | null = null;
    let backdrop: HTMLElement | null = null;
    let startY = 0;
    let dragging = false;
    let samples: Array<{ y: number; t: number }> = [];
    let dismissTimer = 0;

    const clearControls = () => {
      if (!modal) return;
      modal.style.transition = '';
      modal.style.transform = '';
      modal.style.opacity = '';
      modal.style.animation = '';
      modal.style.userSelect = '';
      modal.removeAttribute('data-dragging');
      if (backdrop) {
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      }
    };

    const velocity = () => {
      if (samples.length < 2) return 0;
      const last = samples[samples.length - 1];
      const prev = samples[Math.max(0, samples.length - 3)];
      const dt = last.t - prev.t;
      return dt > 0 ? ((last.y - prev.y) / dt) * 1000 : 0;
    };

    const offsetFor = (dy: number) => (dy >= 0 ? dy : -rubberband(-dy, modal?.offsetHeight ?? 480));

    const onDown = (e: PointerEvent) => {
      if (!mobile.matches) return;
      const target = e.target as Element | null;
      const header = target?.closest?.('.modal-header');
      const candidate = header?.closest?.('.modal') as HTMLElement | null;
      if (!candidate) return;
      if (target?.closest?.('button, input, select, textarea, a')) return;

      const bd = candidate.parentElement as HTMLElement | null;
      // "Verifying QR" is a non-dismissible progress modal - leave it alone.
      if (!bd || bd.getAttribute('aria-label') === 'Verifying QR') return;

      modal = candidate;
      backdrop = bd;
      startY = e.clientY;
      dragging = false;
      samples = [{ y: e.clientY, t: performance.now() }];
    };

    const onMove = (e: PointerEvent) => {
      if (!modal) return;
      samples.push({ y: e.clientY, t: performance.now() });
      if (samples.length > 6) samples.shift();

      const dy = e.clientY - startY;
      if (!dragging && Math.abs(dy) > DRAG_THRESHOLD) {
        dragging = true;
        window.clearTimeout(dismissTimer);
        modal.dataset.dragging = '';
        modal.style.animation = 'none';
        modal.style.transition = 'none';
        modal.style.userSelect = 'none';
        if (backdrop) backdrop.style.transition = 'none';
      }
      if (!dragging) return;

      const offset = offsetFor(dy);
      modal.style.transform = `translate3d(0, ${offset}px, 0)`;
      const progress = Math.min(1, Math.max(0, offset / modal.offsetHeight));
      if (backdrop) backdrop.style.opacity = String(1 - progress * 0.55);
    };

    const onEnd = () => {
      if (!modal) return;
      const sheet = modal;
      const bd = backdrop;
      const dy = (samples[samples.length - 1]?.y ?? startY) - startY;
      const offset = offsetFor(dy);
      const v = velocity();
      const wasDragging = dragging;
      modal = null;
      backdrop = null;
      dragging = false;

      if (!wasDragging) return;

      // Decide from where the gesture is heading, not where it stopped:
      // a short flick can carry the sheet past the line, and a long slow
      // drag that is already past it should close even at zero velocity.
      const projected = offset + project(Math.max(0, v));
      const dismiss =
        projected > sheet.offsetHeight * DISMISS_PROJECTED_RATIO || v > DISMISS_VELOCITY;

      if (dismiss) {
        if (reduced.matches) {
          bd?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          return;
        }
        const height = sheet.offsetHeight;
        sheet.style.transition =
          'transform 260ms var(--ease-spring), opacity 200ms ease';
        sheet.style.transform = `translate3d(0, ${height}px, 0)`;
        sheet.style.opacity = '0';
        if (bd) {
          bd.style.transition = 'opacity 200ms ease';
          bd.style.opacity = '0';
        }
        dismissTimer = window.setTimeout(() => {
          bd?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          // If the modal refused to close (busy handler), put it back.
          window.setTimeout(() => {
            if (sheet.isConnected) {
              sheet.style.transition = '';
              sheet.style.transform = '';
              sheet.style.opacity = '';
              sheet.style.animation = '';
              sheet.style.userSelect = '';
              sheet.removeAttribute('data-dragging');
              if (bd) {
                bd.style.transition = '';
                bd.style.opacity = '';
              }
            }
          }, 80);
        }, 260);
        return;
      }

      // Snap back, fast - the spring retargets from the live position, so
      // grabbing mid-snap-back never jumps.
      sheet.style.transition = reduced.matches
        ? 'none'
        : 'transform 280ms var(--ease-spring)';
      sheet.style.transform = '';
      sheet.style.opacity = '';
      if (bd) {
        bd.style.transition = reduced.matches ? 'none' : 'opacity 220ms ease';
        bd.style.opacity = '';
      }
      window.setTimeout(() => {
        if (sheet.isConnected) {
          sheet.style.transition = '';
          sheet.style.animation = '';
          sheet.style.userSelect = '';
          sheet.removeAttribute('data-dragging');
          if (bd) bd.style.transition = '';
        }
      }, 300);
    };

    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onEnd, { passive: true });
    window.addEventListener('pointercancel', onEnd, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.clearTimeout(dismissTimer);
      clearControls();
    };
  }, []);

  return null;
}
