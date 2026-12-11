/**
 * DOM render smoke test (dev-only helper, not part of the app bundle).
 *
 * The module-transform check (scripts/check-ui.mjs) proves the code *parses*,
 * but it cannot prove the app *renders*. This test boots a real DOM, loads
 * the real application entry point through Vite, and asserts that each route
 * paints real content into #root.
 *
 * It is exactly the check that catches import-time crashes such as a
 * mis-configured client SDK taking down the whole React tree.
 *
 * Requires jsdom. Point JSDOM_PATH at a jsdom install, or run `npm i -D jsdom`
 * in this project and the script will find it automatically:
 *
 *   node scripts/render-smoke.mjs
 *   JSDOM_PATH=file:///path/to/jsdom/lib/api.js node scripts/render-smoke.mjs
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

// ─── Locate jsdom ───

let JSDOM;
const candidates = [
  process.env.JSDOM_PATH,
  'jsdom',
  'C:/Users/ABHISHEK VIJAY SHARM/AppData/Local/Temp/opencode/agri-render-test/node_modules/jsdom/lib/api.js',
].filter(Boolean);

for (const spec of candidates) {
  try {
    ({ JSDOM } = await import(spec));
    break;
  } catch {
    /* try the next candidate */
  }
}

if (!JSDOM) {
  console.log('jsdom is not installed — skipping the DOM render smoke test.');
  console.log('Install it with:  npm i -D jsdom');
  process.exit(0);
}

// ─── Routes to render ───

const ROUTES = [
  '/login',
  '/register',
  '/verify',
  '/verify/8f3c1a90-dc21',
  '/farmer',
  '/farmer/lots',
  '/farmer/lots/new',
  '/farmer/lots/LOT-1',
  '/farmer/complaints',
  '/agent',
  '/agent/lots/LOT-1',
  '/agent/history',
  '/nodal',
  '/nodal/packages',
  '/nodal/lots/LOT-1',
  '/testing',
  '/testing/submit',
  '/testing/history',
  '/manufacturer',
  '/manufacturer/lots',
  '/manufacturer/lots/new',
  '/manufacturer/lots/ML-1',
  '/distributor',
  '/distributor/bundles',
  '/retailer',
  '/retailer/inventory',
  '/retailer/complaints',
  '/government',
  '/government/flags',
  '/government/complaints',
  '/supplier',
  '/supplier/assignments',
  '/wallet',
];

// ─── DOM shims ───

function installDom(url) {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div id="root"></div></body></html>',
    { url: `http://localhost:5173${url}`, pretendToBeVisual: true },
  );

  const { window } = dom;

  // jsdom has no layout engine — stub the bits the app touches.
  window.scrollTo = () => {};
  window.matchMedia = () => ({
    matches: false,
    media: '',
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  });

  class IO {
    constructor(cb) {
      this.cb = cb;
    }
    observe(el) {
      this.cb([{ isIntersecting: true, target: el }], this);
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  window.IntersectionObserver = IO;

  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message ?? e)));
  const origError = window.console.error;
  window.console.error = (...args) => {
    const text = args.map(String).join(' ');
    if (!/Not implemented|css|Error: Not implemented/i.test(text)) errors.push(text);
    origError(...args);
  };

  // Publish the DOM globals React and the app expect.
  for (const key of [
    'window',
    'document',
    'navigator',
    'location',
    'history',
    'localStorage',
    'sessionStorage',
    'HTMLElement',
    'Element',
    'Node',
    'Event',
    'CustomEvent',
    'MutationObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'getComputedStyle',
    'DOMParser',
    'XMLHttpRequest',
    'fetch',
  ]) {
    const value = key === 'window' ? window : window[key];
    if (value === undefined) continue;
    try {
      Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    } catch {
      /* some globals are locked down — harmless */
    }
  }

  return { dom, window, errors };
}

// ─── Run ───

const root = process.cwd();
const vite = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let failures = 0;
let rendered = 0;

for (const route of ROUTES) {
  const { window, errors } = installDom(route);

  try {
    // The query string busts Vite's SSR module cache so main.tsx re-executes
    // against the freshly-created DOM for this route.
    await vite.ssrLoadModule(`/src/main.tsx?route=${encodeURIComponent(route)}`);
    await new Promise((r) => setTimeout(r, 60));

    const html = window.document.getElementById('root')?.innerHTML ?? '';

    if (html.trim().length < 40) {
      console.error(`  ✗ ${route} — rendered empty (${html.length} chars)`);
      failures++;
    } else {
      rendered++;
    }

    // A crash inside a lazy import or effect surfaces as a console error.
    const fatal = errors.filter((e) => !/Failed to load resource|404/i.test(e));
    if (fatal.length) {
      console.error(`  ✗ ${route} — runtime error: ${fatal[0]}`);
      failures++;
    }
  } catch (err) {
    console.error(`  ✗ ${route} — threw: ${err?.message ?? err}`);
    failures++;
  }
}

await vite.close();

console.log(`\nRendered ${rendered}/${ROUTES.length} routes into the DOM.`);
if (failures) {
  console.error(`${failures} route(s) failed to render.`);
  process.exit(1);
}
console.log('✓ DOM render smoke test passed — every route paints real content.');
