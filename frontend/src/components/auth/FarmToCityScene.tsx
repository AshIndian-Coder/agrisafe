/**
 * The animated farm-to-city journey on the sign-in panel.
 *
 * The supplied illustration is the stage: a gold custody trail runs the
 * length of the road and a produce token travels it, waking each station as
 * it arrives. Stations are anchored in the illustration's own 1672 × 941
 * coordinate space, so the trail, rings and tags stay pinned to the artwork
 * at any size. One authored 18-second loop, driven entirely by CSS.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import farmToCity from '../../assets/farm-to-city.png';

/** Style helper for the scene's custom properties. */
const vars = (value: Record<string, string>) => value as unknown as CSSProperties;

interface Station {
  x: number;
  y: number;
  label: string;
  /** Seconds into the 18s loop when the token reaches this station. */
  at: number;
}

const STATIONS: Station[] = [
  { x: 110, y: 672, label: 'Harvest', at: 0 },
  { x: 305, y: 668, label: 'Handover', at: 3 },
  { x: 575, y: 662, label: 'Warehouse', at: 6 },
  { x: 930, y: 652, label: 'Lab check', at: 9 },
  { x: 1250, y: 648, label: 'Market', at: 12 },
  { x: 1490, y: 655, label: 'Your table', at: 15 },
];

const IMAGE_W = 1672;
const IMAGE_H = 941;

/** The road, in illustration coordinates, through every station. */
const TRAIL =
  'M 110 672 C 200 670 250 668 305 668 C 400 666 490 664 575 662 C 700 658 830 654 930 652 ' +
  'C 1040 650 1160 648 1250 648 C 1340 648 1430 650 1490 655';

const MOTES = [
  { x: 88, y: 800, r: 1.6, delay: '-1s', dur: '11s' },
  { x: 164, y: 764, r: 1.2, delay: '-5s', dur: '13s' },
  { x: 238, y: 828, r: 1.7, delay: '-8s', dur: '12s' },
  { x: 318, y: 786, r: 1.1, delay: '-3s', dur: '14s' },
  { x: 404, y: 818, r: 1.5, delay: '-6s', dur: '10s' },
  { x: 468, y: 772, r: 1.2, delay: '-9s', dur: '15s' },
  { x: 552, y: 806, r: 1.4, delay: '-2s', dur: '12s' },
];

export function FarmToCityScene() {
  const sceneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = sceneRef.current;
    const host = node?.closest('.auth-side');
    if (!node || !host) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (reduce.matches || !fine.matches) return;

    let frame = 0;
    const onMove = (event: Event) => {
      const { clientX, clientY } = event as PointerEvent;
      const rect = host.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
      const py = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.style.setProperty('--ftc-px', px.toFixed(3));
        node.style.setProperty('--ftc-py', py.toFixed(3));
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      node.style.setProperty('--ftc-px', '0');
      node.style.setProperty('--ftc-py', '0');
    };

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // The token keyframes read these, so the station list stays the only source
  // of truth for both the SVG and the CSS animation.
  const tokenStyle = vars(
    Object.fromEntries(
      STATIONS.flatMap((s, i) => [
        [`--ftc-x${i + 1}`, `${s.x}px`],
        [`--ftc-y${i + 1}`, `${s.y}px`],
      ]),
    ),
  );

  return (
    <div className="ftc-scene" ref={sceneRef} aria-hidden="true">
      <div className="ftc-frame">
        <div className="ftc-drift">
          <img className="ftc-art" src={farmToCity} alt="" draggable={false} />
          <svg
            className="ftc-overlay"
            viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`}
            focusable="false"
            role="presentation"
          >
            <path className="ftc-trail-base" d={TRAIL} />
            <path className="ftc-trail" d={TRAIL} />
            {STATIONS.map((s) => (
              <circle key={`dot-${s.label}`} className="ftc-dot" cx={s.x} cy={s.y} r="4" />
            ))}
            {STATIONS.map((s) => (
              <circle
                key={`ring-${s.label}`}
                className="ftc-ring"
                cx={s.x}
                cy={s.y}
                r="9"
                style={vars({ '--at': `${s.at}s` })}
              />
            ))}
            <g className="ftc-token" style={tokenStyle}>
              <circle r="13" fill="rgba(242, 201, 104, 0.18)" />
              <circle r="6.5" fill="#f2c968" />
              <circle r="2.4" fill="#1c4636" />
            </g>
            {MOTES.map((m) => (
              <circle
                key={`${m.x}-${m.y}`}
                className="ftc-mote"
                cx={m.x}
                cy={m.y}
                r={m.r}
                fill="#ffe7a8"
                style={vars({ '--ftc-delay': m.delay, '--ftc-dur': m.dur })}
              />
            ))}
          </svg>
          <div className="ftc-tags">
            {STATIONS.map((s) => (
              <span
                key={s.label}
                className="ftc-tag"
                style={vars({
                  left: `${(s.x / IMAGE_W) * 100}%`,
                  top: `${((s.y + 26) / IMAGE_H) * 100}%`,
                  '--at': `${s.at}s`,
                })}
              >
                {s.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
