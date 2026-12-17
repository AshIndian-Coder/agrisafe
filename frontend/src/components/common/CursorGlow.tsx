/**
 * CursorGlow - the pointer's own feedback layer.
 *
 * A soft green aura flows with the pointer: a two-dot comet (a head on the
 * CURRENT pointer position, a tail that chases it with a spring lag), so
 * movement reads as wind rather than as a ball glued to the tip. The
 * follower listens to raw pointermove and writes style.transform directly
 * - no React state, no per-frame allocation, no layout. Under
 * prefers-reduced-motion the lag collapses to 1:1 and the aura is static.
 *
 * Pressing anywhere sends a one-shot radiant burst from the exact point of
 * contact. The burst carries the pressed element's own accent colour (from
 * its `--radiant` / computed background) and expands past it; a clipped
 * ring is painted into the element itself when it has overflow:hidden, so
 * the whole tab/box "fills" with the colour, like ink spreading into it.
 *
 * Colour auto-switches by what is under the pointer: over light surfaces
 * the aura is green; over dark/green surfaces it flips to white. The
 * decision is made from the pixel the pointer is actually above, sampled
 * on press (and throttled on move) via document.elementsFromPoint.
 */
import { useEffect, useRef } from 'react';

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

/** Never let a burst storm (rapid taps) pile up nodes. */
const MAX_BURSTS = 6;
/** Spring chase: higher = snappier tail. Tuned so the trail reads as wind. */
const CHASE = 0.16;
/** The page paper every stack is composited over. */
const PAPER: RGB = [245, 245, 247];

/**
 * Parse a CSS colour to RGBA. Handles hex (which gradients use) and
 * rgb()/rgba() (which computed styles return). Alpha matters: a
 * transparent layer must never read as black.
 */
function parseColor(value: string): RGBA | null {
  if (!value) return null;
  const v = value.trim();
  if (v.startsWith('#')) {
    const hex = v.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        1,
      ];
    }
    if (hex.length === 6 || hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      ];
    }
    return null;
  }
  const m = v.match(/[\d.]+/g);
  if (!m || m.length < 3) return null;
  return [Number(m[0]), Number(m[1]), Number(m[2]), m[3] !== undefined ? Number(m[3]) : 1];
}

/** Average the first two colour stops of a gradient into one layer. */
function gradientLayer(image: string): RGBA | null {
  if (!image || image === 'none') return null;
  const tokens = image.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g);
  if (!tokens) return null;
  const stops = tokens.map(parseColor).filter((c): c is RGBA => c !== null);
  if (!stops.length) return null;
  const take = stops.slice(0, 2);
  const avg = (i: number) => take.reduce((s, c) => s + c[i], 0) / take.length;
  return [avg(0), avg(1), avg(2), Math.max(...take.map((c) => c[3]))];
}

function isDark([r, g, b]: RGB): boolean {
  // Perceived-lightness (Rec. 601). Greens feel dark at ~0.45.
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.45 || (g > r + 18 && g > b + 18 && lum < 0.62);
}

export function CursorGlow() {
  const auraRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const aura = auraRef.current;
    const tail = tailRef.current;
    const layer = layerRef.current;
    if (!aura || !tail || !layer) return;

    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let x = -100;
    let y = -100;
    let headX = -100;
    let headY = -100;
    let tailX = -100;
    let tailY = -100;
    let raf = 0;
    let lastSample = 0;

    const setTransform = (el: HTMLDivElement, px: number, py: number) => {
      el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
    };

    const sampleInk = (px: number, py: number): boolean => {
      const stack = document.elementsFromPoint(px, py);
      const layers: RGBA[] = [];
      for (const el of stack) {
        if (el === aura || el === tail || el === layer) continue;
        const cs = getComputedStyle(el);
        const bg = parseColor(cs.backgroundColor);
        if (bg && bg[3] >= 0.02) {
          layers.push(bg);
          continue;
        }
        // Transparent background: the surface may be a gradient instead.
        const grad = gradientLayer(cs.backgroundImage);
        if (grad) layers.push(grad);
      }
      // Composite bottom-up over the page paper, exactly as painted.
      let out: RGB = [...PAPER];
      for (let i = layers.length - 1; i >= 0; i--) {
        const [r, g, b, a] = layers[i];
        out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
      }
      return isDark(out);
    };

    const paint = () => {
      const chase = reduced.matches ? 1 : CHASE;
      // Track phase is 1:1 - the head IS the pointer, no spring. Only the
      // decorative tail lags; that lag is the wind, not the tracking.
      headX = x;
      headY = y;
      tailX += (x - tailX) * chase;
      tailY += (y - tailY) * chase;
      setTransform(aura, headX, headY);
      setTransform(tail, tailX, tailY);
      if (Math.abs(x - tailX) > 0.3 || Math.abs(y - tailY) > 0.3) {
        raf = requestAnimationFrame(paint);
      } else {
        raf = 0;
      }
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (fine.matches) {
        aura.classList.add('is-visible');
        tail.classList.add('is-visible');
      }
      kick();
      const now = performance.now();
      if (now - lastSample > 120) {
        lastSample = now;
        const dark = fine.matches && sampleInk(x, y);
        aura.classList.toggle('is-dark', dark);
        tail.classList.toggle('is-dark', dark);
      }
    };

    const onDown = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      headX = x;
      headY = y;
      tailX = x;
      tailY = y;
      paint();
      if (fine.matches) {
        aura.classList.add('is-visible', 'is-press');
        tail.classList.add('is-visible');
      }
      const dark = fine.matches && sampleInk(x, y);
      aura.classList.toggle('is-dark', dark);
      tail.classList.toggle('is-dark', dark);

      // The tapped element's own radiant colour, when it declares one.
      const target = (e.target as Element | null)?.closest?.(
        '[data-radiant], button, a, [role="button"], input, select, textarea, .card, .row',
      );
      const solo = (e.target as Element | null)?.closest?.(
        '.btn, .btn-primary, .btn-secondary, .btn-danger, .nav-item, .bnav-item, .role-option, .pin-box, .input, .select, .textarea',
      );

      const burst = document.createElement('span');
      burst.className = 'cursor-burst';
      burst.style.left = `${e.clientX}px`;
      burst.style.top = `${e.clientY}px`;
      const declared = target
        ? getComputedStyle(target).getPropertyValue('--radiant').trim()
        : '';
      if (declared) burst.style.setProperty('--burst', declared);
      burst.addEventListener('animationend', () => burst.remove(), { once: true });
      layer.appendChild(burst);
      while (layer.childElementCount > MAX_BURSTS) layer.firstElementChild?.remove();

      // Ink into the box itself: a ring expanding inside the element when
      // it can clip it. This is what makes the whole tab fill the colour.
      if (solo && getComputedStyle(solo).overflow === 'hidden') {
        const ink = document.createElement('span');
        ink.className = 'cursor-ink';
        const r = solo.getBoundingClientRect();
        ink.style.left = `${e.clientX - r.left}px`;
        ink.style.top = `${e.clientY - r.top}px`;
        if (declared) ink.style.setProperty('--burst', declared);
        ink.addEventListener('animationend', () => ink.remove(), { once: true });
        solo.appendChild(ink);
      }
    };

    const onUp = () => aura.classList.remove('is-press');

    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) {
        aura.classList.remove('is-visible');
        tail.classList.remove('is-visible');
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('pointerout', onOut, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointerout', onOut);
    };
  }, []);

  return (
    <>
      <div ref={auraRef} className="cursor-aura" aria-hidden="true" />
      <div ref={tailRef} className="cursor-tail" aria-hidden="true" />
      <div ref={layerRef} className="cursor-burst-layer" aria-hidden="true" />
    </>
  );
}
