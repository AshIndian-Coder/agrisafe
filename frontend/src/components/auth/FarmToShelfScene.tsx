/**
 * The animated farm-to-shelf diorama on the sign-in panel.
 *
 * A layered 2.5D scene: the farmer works the field, collection agents crate
 * the harvest, and a tester scans a sample at the bench. Each depth layer
 * carries a parallax factor so a pointer gently separates the planes, and the
 * whole thing is a self-contained SVG so it stays crisp at any size.
 */
import { useEffect, useRef, type CSSProperties } from 'react';

/** Style helper for the scene's custom properties. */
const vars = (value: Record<string, string>) => value as unknown as CSSProperties;

const TREES = [
  0, 32, 64, 98, 130, 164, 196, 230, 262, 296, 330, 362, 396, 430, 462, 496, 530, 562, 596, 630, 664,
  698,
];

const MID_CROPS = [26, 62, 100, 136, 210, 246, 282, 318, 452, 488, 524, 560, 596, 632, 668];

const FOREGROUND_GRASS = [14, 52, 90, 128, 166, 204, 242, 280, 318, 356, 394, 432, 470, 508, 546, 584, 622, 660, 698];

const MOTES = [
  { x: 96, y: 330, r: 1.4, delay: '-2s', duration: '12s' },
  { x: 176, y: 300, r: 1.1, delay: '-6s', duration: '14s' },
  { x: 258, y: 268, r: 1.6, delay: '-1s', duration: '11s' },
  { x: 330, y: 318, r: 1, delay: '-8s', duration: '15s' },
  { x: 432, y: 292, r: 1.3, delay: '-4s', duration: '13s' },
  { x: 556, y: 270, r: 1.5, delay: '-7s', duration: '12s' },
  { x: 640, y: 308, r: 1.1, delay: '-3s', duration: '14s' },
];

const NODES = [
  { x: 150, y: 366, delay: '0s' },
  { x: 370, y: 360, delay: '-1.7s' },
  { x: 606, y: 350, delay: '-3.4s' },
];

export function FarmToShelfScene() {
  const sceneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = sceneRef.current;
    const host = node?.parentElement;
    if (!node || !host) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (reduce.matches || !fine.matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      const py = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.style.setProperty('--fts-px', px.toFixed(3));
        node.style.setProperty('--fts-py', py.toFixed(3));
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      node.style.setProperty('--fts-px', '0');
      node.style.setProperty('--fts-py', '0');
    };

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="auth-scene" ref={sceneRef} aria-hidden="true">
      <svg
        className="auth-scene-svg"
        viewBox="0 0 720 420"
        preserveAspectRatio="xMidYMax slice"
        focusable="false"
        role="presentation"
      >
        <defs>
          <linearGradient id="fts-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#16362a" />
            <stop offset="0.46" stopColor="#214a36" />
            <stop offset="0.72" stopColor="#3a6442" />
            <stop offset="0.9" stopColor="#5d7c4a" />
            <stop offset="1" stopColor="#7d8d4f" />
          </linearGradient>
          <radialGradient id="fts-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe7a8" stopOpacity="0.95" />
            <stop offset="0.34" stopColor="#f2c96d" stopOpacity="0.45" />
            <stop offset="0.7" stopColor="#e4b54b" stopOpacity="0.14" />
            <stop offset="1" stopColor="#e4b54b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fts-horizon" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe0a0" stopOpacity="0.5" />
            <stop offset="0.6" stopColor="#f0c877" stopOpacity="0.18" />
            <stop offset="1" stopColor="#f0c877" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="fts-hill-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a7a56" />
            <stop offset="1" stopColor="#2c533c" />
          </linearGradient>
          <linearGradient id="fts-hill-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3d6b4a" />
            <stop offset="1" stopColor="#234a35" />
          </linearGradient>
          <linearGradient id="fts-field-1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#396b4c" />
            <stop offset="1" stopColor="#26523a" />
          </linearGradient>
          <linearGradient id="fts-field-2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a5a40" />
            <stop offset="1" stopColor="#17382a" />
          </linearGradient>
          <linearGradient id="fts-path" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c19461" />
            <stop offset="1" stopColor="#7a5c40" />
          </linearGradient>
          <linearGradient id="fts-scan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe39a" stopOpacity="0.75" />
            <stop offset="1" stopColor="#e4b54b" stopOpacity="0" />
          </linearGradient>

          <g id="fts-wheat">
            <path
              d="M0 0 C -1 -10 1 -20 0 -30"
              stroke="#b3cc86"
              strokeWidth="1.3"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M0 -30 C -4 -33 -4 -39 0 -42 C 4 -39 4 -33 0 -30 Z" fill="#eecb7c" />
            <path
              d="M-1 -34 C -5 -36 -6 -39 -5 -42"
              stroke="#f8e2ac"
              strokeWidth="1"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M1 -36 C 5 -38 6 -41 5 -44"
              stroke="#f8e2ac"
              strokeWidth="1"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M0 -14 C -5 -15 -8 -19 -8 -23"
              stroke="#b3cc86"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M0 -9 C 5 -10 8 -14 8 -18"
              stroke="#b3cc86"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
          </g>

          <g id="fts-tree">
            <path d="M0 0 C -6 0 -8 -6 -4 -9 C -6 -14 0 -17 4 -13 C 8 -16 13 -10 9 -6 C 12 -2 7 2 2 0 Z" />
          </g>

          <g id="fts-grass-tuft">
            <path d="M0 0 C -5 -12 -7 -24 -3 -34 C 1 -24 2 -12 0 0 Z" fill="#143826" />
            <path d="M3 0 C 7 -10 11 -18 16 -26 C 12 -14 9 -7 5 0 Z" fill="#0f2b1d" />
            <path d="M-3 0 C -8 -8 -12 -14 -14 -22 C -9 -12 -6 -6 -2 0 Z" fill="#193f2a" />
          </g>
        </defs>

        <rect width="720" height="420" fill="url(#fts-sky)" />

        {/* horizon haze + low sun */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '2px', '--fts-dy': '1px' })}>
          <ellipse cx="470" cy="248" rx="330" ry="58" fill="url(#fts-horizon)" />
          <circle className="fts-sun" cx="516" cy="220" r="150" fill="url(#fts-sun)" />
          <circle cx="516" cy="220" r="20" fill="#ffe7a8" opacity="0.55" />
          <circle cx="516" cy="220" r="28" fill="none" stroke="#ffe7a8" strokeWidth="0.8" opacity="0.35" />
        </g>

        {/* birds crossing the light */}
        <g fill="none" stroke="#e9f0dc" strokeWidth="1.2" strokeLinecap="round">
          <path
            className="fts-bird"
            d="M0 0 q 4 -3.5 8 0 q 4 -3.5 8 0"
            style={vars({ '--fts-dur': '54s', '--fts-delay': '-8s' })}
          />
          <path
            className="fts-bird"
            d="M0 0 q 3 -2.6 6 0 q 3 -2.6 6 0"
            style={vars({ '--fts-dur': '66s', '--fts-delay': '-30s' })}
          />
          <path
            className="fts-bird"
            d="M0 0 q 3.4 -3 7 0 q 3.4 -3 7 0"
            style={vars({ '--fts-dur': '60s', '--fts-delay': '-46s' })}
          />
        </g>

        {/* far hills */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '4px', '--fts-dy': '2px' })}>
          <path
            d="M0 240 C 90 216 180 208 272 222 C 360 236 430 212 520 208 C 608 204 668 218 720 210 L 720 272 L 0 272 Z"
            fill="url(#fts-hill-a)"
          />
          <path
            d="M0 240 C 90 216 180 208 272 222 C 360 236 430 212 520 208 C 608 204 668 218 720 210"
            fill="none"
            stroke="#ffe2a4"
            strokeWidth="1.4"
            opacity="0.38"
          />
        </g>

        {/* near hills + treeline */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '6px', '--fts-dy': '3px' })}>
          <path
            d="M0 256 C 78 238 176 232 268 244 C 366 258 456 234 552 238 C 628 241 678 250 720 244 L 720 296 L 0 296 Z"
            fill="url(#fts-hill-b)"
          />
          <path
            d="M0 256 C 78 238 176 232 268 244 C 366 258 456 234 552 238 C 628 241 678 250 720 244"
            fill="none"
            stroke="#f2d493"
            strokeWidth="1"
            opacity="0.22"
          />
          <g fill="#1b4330">
            {TREES.map((x, i) => (
              <use
                key={x}
                href="#fts-tree"
                transform={`translate(${x} ${256 + (i % 3) * 2}) scale(${0.9 + (i % 4) * 0.08})`}
              />
            ))}
          </g>
        </g>

        {/* drifting mist */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '5px', '--fts-dy': '2px' })}>
          <ellipse className="fts-mist" cx="300" cy="272" rx="240" ry="14" fill="#dcebd2" opacity="0.08" />
          <ellipse
            className="fts-mist"
            cx="470"
            cy="286"
            rx="280"
            ry="12"
            fill="#f6e6bd"
            opacity="0.07"
            style={vars({ '--fts-delay': '-9s' })}
          />
        </g>

        {/* field behind the path */}
        <g transform="translate(0 -40)">
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '8px', '--fts-dy': '3.5px' })}>
          <path
            d="M0 286 C 130 268 250 272 370 282 C 490 292 610 272 720 278 L 720 400 L 0 408 Z"
            fill="url(#fts-field-1)"
          />
          <path
            d="M0 286 C 130 268 250 272 370 282 C 490 292 610 272 720 278"
            fill="none"
            stroke="#cfe39f"
            strokeWidth="1"
            opacity="0.45"
          />
          <path
            d="M0 308 C 150 292 280 296 400 304 C 520 312 620 294 720 298"
            fill="none"
            stroke="#6f9c6d"
            strokeWidth="1.1"
            opacity="0.6"
          />
          <path
            d="M0 330 C 160 314 300 316 420 324 C 540 332 630 316 720 318"
            fill="none"
            stroke="#6f9c6d"
            strokeWidth="1.1"
            opacity="0.5"
          />
        </g>

        {/* wheat rows */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '9px', '--fts-dy': '4px' })}>
          {MID_CROPS.map((x, i) => (
            <g key={x} transform={`translate(${x} ${345 + (i % 3) * 3}) scale(${0.7 + (i % 3) * 0.09})`}>
              <use
                className="fts-crop"
                href="#fts-wheat"
                style={vars({
                  '--fts-sway': `${5 + (i % 4)}s`,
                  '--fts-delay': `${-((i * 0.7) % 5)}s`,
                })}
              />
            </g>
          ))}
        </g>

        {/* the custody path */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '11px', '--fts-dy': '4.5px' })}>
          <path
            d="M-20 408 C 120 374 240 362 360 362 C 480 362 600 372 740 346"
            fill="none"
            stroke="url(#fts-path)"
            strokeWidth="30"
            strokeLinecap="round"
          />
          <path
            d="M-20 404 C 120 370 240 358 360 358 C 480 358 600 368 740 342"
            fill="none"
            stroke="#d9b083"
            strokeWidth="1.3"
            strokeDasharray="2 8"
            opacity="0.55"
          />
        </g>

        {/* gold custody trail + handoff nodes */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '11px', '--fts-dy': '4.5px' })}>
          <path
            className="fts-trail"
            d="M 150 366 C 230 360 300 358 370 360 C 450 362 520 356 606 350"
            fill="none"
            stroke="#f2c968"
            strokeWidth="1.6"
            strokeDasharray="4 10"
            opacity="0.9"
            strokeLinecap="round"
          />
          {NODES.map((n) => (
            <g key={n.x}>
              <circle cx={n.x} cy={n.y} r="2.8" fill="#f2c968" />
              <circle
                className="fts-node-ring"
                cx={n.x}
                cy={n.y}
                r="5"
                fill="none"
                stroke="#f2c968"
                strokeWidth="1"
                style={vars({ '--fts-delay': n.delay })}
              />
            </g>
          ))}
        </g>

        {/* ── Farmer ── */}
        <g transform="translate(140 366) scale(1.28)">
          <ellipse cx="2" cy="1" rx="19" ry="4" fill="#0a1d15" opacity="0.45" />
          <g className="fts-bob">
            <path d="M-6 -15 L-10 0" stroke="#3a523c" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M5 -15 L9 0" stroke="#3a523c" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M-11 -44 C -5 -49 6 -49 12 -43 L9 -14 L-9 -14 Z" fill="#f7efdb" />
            <path
              d="M-11 -44 C -5 -49 6 -49 12 -43 L10 -32 C 2 -36 -5 -35 -10 -31 Z"
              fill="#96ad7f"
            />
            <path d="M-9 -26 L10 -24" stroke="#e8ad42" strokeWidth="2.4" strokeLinecap="round" />
            <path
              d="M8 -40 C 13 -35 16 -31 18 -28"
              stroke="#e0b183"
              strokeWidth="3.6"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="1" cy="-50" r="6.4" fill="#e0b183" />
            <ellipse cx="1" cy="-54" rx="14" ry="3.8" fill="#e3b45a" />
            <path d="M-6.5 -54 Q1 -64 8.5 -54 Z" fill="#f2cc7c" />
            <path d="M8.5 -54 Q6 -59 3 -61" fill="none" stroke="#ffe7ae" strokeWidth="1" opacity="0.9" />
            <g className="fts-hoe">
              <path d="M18 -28 L38 -3" stroke="#d1a974" strokeWidth="2" strokeLinecap="round" />
              <path d="M35 -7 L44 0 L36 3 Z" fill="#d5ded7" />
            </g>
          </g>
        </g>

        {/* ── Collection agents ── */}
        <g transform="translate(352 366) scale(1.2)">
          <ellipse cx="0" cy="1" rx="17" ry="3.6" fill="#081b12" opacity="0.45" />
          <g className="fts-bob" style={vars({ '--fts-bob-delay': '-0.8s' })}>
            <path d="M-6 -15 L-9 0" stroke="#3a523c" strokeWidth="5" strokeLinecap="round" />
            <path d="M4 -15 L8 0" stroke="#3a523c" strokeWidth="5" strokeLinecap="round" />
            <path d="M-9 -42 C -3 -47 6 -47 11 -41 L9 -13 L-9 -13 Z" fill="#a9bd97" />
            <path
              d="M-9 -42 C -3 -47 6 -47 11 -41 L10 -34 C 2 -38 -4 -37 -9 -33 Z"
              fill="#829a72"
            />
            <path
              d="M7 -38 C 12 -34 15 -31 17 -27"
              stroke="#e0b183"
              strokeWidth="3.4"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="1" cy="-48" r="6" fill="#e0b183" />
            <path d="M-6 -50 Q1 -58 8 -50 Z" fill="#e9bb62" />
            <path d="M-10 -50 L10 -50" stroke="#e3b45a" strokeWidth="1.6" strokeLinecap="round" />
            <g transform="translate(17 -22)">
              <path d="M-7 -2 L7 -2 L5 6 L-5 6 Z" fill="#b8915f" />
              <path d="M-7 -2 L7 -2" stroke="#d1a974" strokeWidth="1.4" />
              <path d="M-5 4 L5 4" stroke="#8a6a45" strokeWidth="1" />
              <use href="#fts-wheat" transform="translate(-4 -8) scale(0.45)" />
              <use href="#fts-wheat" transform="translate(2 -9) scale(0.5)" />
            </g>
          </g>
        </g>

        <g transform="translate(408 368) scale(1.14)">
          <ellipse cx="0" cy="1" rx="14" ry="3.2" fill="#081b12" opacity="0.4" />
          <g className="fts-bob" style={vars({ '--fts-bob-delay': '-1.9s' })}>
            <path d="M-5 -13 L-8 0" stroke="#3a523c" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M4 -13 L7 0" stroke="#3a523c" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M-8 -38 C -2 -43 6 -42 10 -36 L8 -12 L-8 -12 Z" fill="#8fa67c" />
            <path
              d="M8 -34 C 12 -30 14 -27 16 -23"
              stroke="#e0b183"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="0" cy="-44" r="5.6" fill="#e0b183" />
            <path d="M-5 -46 Q0 -53 6 -46 Z" fill="#2f4636" />
          </g>
        </g>

        {/* crates + QR tag */}
        <g transform="translate(434 366) scale(1.16)">
          <path d="M-16 -10 L0 -16 L16 -10 L16 0 L0 6 L-16 0 Z" fill="#8f6b47" />
          <path d="M-16 -10 L0 -16 L16 -10 L0 -4 Z" fill="#c9a06a" />
          <path d="M0 -4 L0 6 L16 0 L16 -10 Z" fill="#6f5337" />
          <path d="M-12 -8 L-4 -11" stroke="#b8915f" strokeWidth="1" />
          <g className="fts-crate">
            <path d="M-16 -24 L0 -30 L16 -24 L16 -14 L0 -8 L-16 -14 Z" fill="#8f6b47" />
            <path d="M-16 -24 L0 -30 L16 -24 L0 -18 Z" fill="#c9a06a" />
            <path d="M0 -18 L0 -8 L16 -14 L16 -24 Z" fill="#6f5337" />
            <path d="M-12 -22 L-4 -25" stroke="#b8915f" strokeWidth="1" />
          </g>
          <g transform="translate(14 -40)">
            <g className="fts-qr">
              <rect x="-8" y="-8" width="16" height="16" rx="2.5" fill="#f8f3e3" />
              <path
                d="M-5 -5 h3 v3 h-3 Z M2 -5 h3 v3 h-3 Z M-5 2 h3 v3 h-3 Z M1 1 h1.6 v1.6 h-1.6 Z M3 3 h1.6 v1.6 h-1.6 Z"
                fill="#1c4636"
              />
            </g>
          </g>
        </g>

        {/* tossed wheat */}
        <g transform="translate(374 344)">
          <g className="fts-toss">
            <use href="#fts-wheat" transform="scale(0.8)" />
          </g>
        </g>

        {/* ── Testing bench ── */}
        <g transform="translate(520 368) scale(1.16)">
          <ellipse cx="0" cy="2" rx="36" ry="5" fill="#081b12" opacity="0.4" />

          {/* technician behind the bench */}
          <g transform="translate(-4 -6) scale(0.8)">
            <g className="fts-bob" style={vars({ '--fts-bob-delay': '-1.2s' })}>
              <path d="M-5 -13 L-7 0" stroke="#3a523c" strokeWidth="4.6" strokeLinecap="round" />
              <path d="M4 -13 L6 0" stroke="#3a523c" strokeWidth="4.6" strokeLinecap="round" />
              <path d="M-8 -38 C -2 -43 6 -42 10 -36 L8 -12 L-8 -12 Z" fill="#e9f0dd" />
              <circle cx="0" cy="-44" r="5.6" fill="#e0b183" />
              <path d="M-5 -46 Q0 -53 6 -46 Z" fill="#2f4636" />
              <rect
                x="-11"
                y="-30"
                width="9"
                height="12"
                rx="1"
                fill="#e8dfc4"
                transform="rotate(-12)"
              />
              <path d="M-8 -26 L-5 -26 M-8 -23 L-5 -23" stroke="#8a846f" strokeWidth="0.8" />
            </g>
          </g>

          {/* bench */}
          <path d="M-30 -2 L-30 -24" stroke="#6d5136" strokeWidth="3" />
          <path d="M24 -2 L24 -26" stroke="#6d5136" strokeWidth="3" />
          <path d="M-36 -26 L24 -32 L34 -26 L-26 -20 Z" fill="#a37d52" />
          <path d="M-36 -26 L24 -32 L34 -26 L-36 -24 Z" fill="#c9a06a" />

          {/* sample tray */}
          <path d="M-18 -30 L2 -33 L10 -28 L-10 -25 Z" fill="#f0e8d2" />
          <circle cx="-9" cy="-29" r="1.4" fill="#eecb7c" />
          <circle cx="-5" cy="-30.4" r="1.4" fill="#eecb7c" />
          <circle cx="-1" cy="-30" r="1.4" fill="#eecb7c" />

          {/* flask */}
          <path d="M14 -33 L16 -42 L24 -42 L26 -33 Z" fill="#c9ddc9" opacity="0.7" />
          <path d="M17 -42 L23 -42" stroke="#e6efe4" strokeWidth="1.4" />
          <path d="M19 -39 L21 -39" stroke="#e8ad42" strokeWidth="1" />

          {/* scanner + sweeping cone */}
          <g transform="translate(0 -52)">
            <path d="M-8 0 L8 0 L4 6 L-4 6 Z" fill="#bfd2bf" opacity="0.9" />
            <g className="fts-scan">
              <path d="M0 6 L-20 54 L20 54 Z" fill="url(#fts-scan)" />
              <path d="M0 6 L-20 54" stroke="#ffe39a" strokeWidth="0.8" opacity="0.7" />
              <path d="M0 6 L20 54" stroke="#ffe39a" strokeWidth="0.8" opacity="0.7" />
            </g>
          </g>

          {/* verdict */}
          <g transform="translate(54 -66)">
            <g className="fts-check">
              <circle r="9" fill="#f2c968" />
              <path
                d="M-4 0 L-1 3.4 L4.4 -3"
                stroke="#173629"
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* tester with magnifier */}
          <g transform="translate(46 0)">
            <ellipse cx="0" cy="1" rx="12" ry="3" fill="#081b12" opacity="0.4" />
            <g className="fts-bob" style={vars({ '--fts-bob-delay': '-2.4s' })}>
              <path d="M-6 -15 L-8 0" stroke="#3a523c" strokeWidth="5" strokeLinecap="round" />
              <path d="M4 -15 L7 0" stroke="#3a523c" strokeWidth="5" strokeLinecap="round" />
              <path d="M-9 -42 C -3 -47 6 -47 11 -41 L10 -12 L-9 -12 Z" fill="#faf3df" />
              <path
                d="M-9 -42 C -3 -47 6 -47 11 -41 L10 -30 C 2 -34 -4 -33 -9 -29 Z"
                fill="#e2ead2"
              />
              <path
                d="M-7 -38 C -12 -34 -16 -32 -20 -30"
                stroke="#e0b183"
                strokeWidth="3.4"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="1" cy="-48" r="6" fill="#e0b183" />
              <path d="M-5 -50 Q1 -57 7 -50 Q1 -53 -5 -50 Z" fill="#2f4636" />
              <g transform="translate(-22 -30)">
                <circle r="5" fill="#c9ddc9" fillOpacity="0.35" stroke="#f2c968" strokeWidth="1.4" />
                <path d="M3 4 L7 8" stroke="#f2c968" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            </g>
          </g>
        </g>
        </g>

        {/* foreground field */}
        <g className="auth-scene-layer" style={vars({ '--fts-dx': '14px', '--fts-dy': '6px' })}>
          <path
            d="M0 384 C 160 368 320 376 480 384 C 580 389 660 380 720 376 L 720 420 L 0 420 Z"
            fill="url(#fts-field-2)"
          />
          {FOREGROUND_GRASS.map((x, i) => (
            <g key={x} transform={`translate(${x} ${420 + (i % 2)}) scale(${1.2 + (i % 3) * 0.2})`}>
              <use
                className="fts-grass"
                href="#fts-grass-tuft"
                style={vars({
                  '--fts-sway': `${6 + (i % 4)}s`,
                  '--fts-delay': `${-((i * 0.9) % 6)}s`,
                })}
              />
            </g>
          ))}
          {/* tall framing stalks */}
          <g transform="translate(8 420) scale(2.6)" opacity="0.9">
            <use className="fts-grass" href="#fts-grass-tuft" style={vars({ '--fts-sway': '7.2s' })} />
          </g>
          <g transform="translate(692 420) scale(2.4)" opacity="0.9">
            <use
              className="fts-grass"
              href="#fts-grass-tuft"
              style={vars({ '--fts-sway': '8s', '--fts-delay': '-3s' })}
            />
          </g>
        </g>

        {/* drifting motes */}
        <g>
          {MOTES.map((m) => (
            <circle
              key={`${m.x}-${m.y}`}
              className="fts-mote"
              cx={m.x}
              cy={m.y}
              r={m.r}
              fill="#f8dc9c"
              style={vars({ '--fts-delay': m.delay, '--fts-dur': m.duration })}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
