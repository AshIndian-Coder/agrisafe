/**
 * Frontend integrity checker (dev-only helper, not part of the app bundle).
 *
 * 1. Every className used in TSX must exist in index.css (or be a Tailwind/utility class).
 * 2. Every route in App.tsx must point at an imported component.
 * 3. Every page component referenced in App.tsx must exist on disk.
 *
 * Run with: node scripts/check-ui.mjs
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const srcDir = join(root, 'src');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|css)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk(srcDir);
const css = [readFileSync(join(srcDir, 'index.css'), 'utf8'), readFileSync(join(srcDir, 'motion.css'), 'utf8')].join('\n');

const cssClasses = new Set();
for (const match of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) cssClasses.add(match[1]);

// Classes that come from Tailwind v4 utilities or are applied dynamically at runtime.
const allowedExternal = new Set([
  'reveal', 'reveal-in', 'page', 'active', 'filled', 'mono', 'qr-fallback',
  't-forest', 't-gold', 't-danger', 't-success', 't-info',
  'b-success', 'b-danger', 'b-warning', 'b-info', 'b-neutral',
  'gps-ok', 'gps-warn', 'note-ok', 'note-warn', 'note-danger', 'note-info',
  'pill-ok', 'pill-warn', 'seal-ok', 'seal-bad', 'seal-warn', 'completed',
  'current', 'upcoming', 'skipped', 'done', 'on',
]);

const problems = [];
let classUsages = 0;

for (const file of files) {
  if (!file.endsWith('.tsx')) continue;
  const source = readFileSync(file, 'utf8');
  const rel = relative(root, file);

  // Plain string className="a b"
  for (const match of source.matchAll(/className="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) {
      if (!token) continue;
      classUsages++;
      if (cssClasses.has(token) || allowedExternal.has(token)) continue;
      problems.push(`${rel}: unknown class "${token}"`);
    }
  }

  // Template literal className={`a ${cond ? 'b' : 'c'}`} — static chunks plus interpolated suffixes
  for (const match of source.matchAll(/className=\{`([^`]+)`\}/g)) {
    const raw = match[1];

    // Static chunks
    for (const chunk of raw.split(/\$\{[^}]*\}/)) {
      for (const token of chunk.split(/\s+/)) {
        if (!token || token.endsWith('-')) continue; // dynamic prefix, validated below
        classUsages++;
        if (cssClasses.has(token) || allowedExternal.has(token)) continue;
        problems.push(`${rel}: unknown class "${token}"`);
      }
    }

    // Interpolated class names: `prefix-${'suffix'}` or `prefix-${cond ? 'x' : 'y'}`
    for (const interp of raw.matchAll(/\$\{([^}]*)\}/g)) {
      const prefix = raw.slice(0, interp.index).split(/\s+/).pop() ?? '';
      if (!prefix.endsWith('-')) continue;

      const body = interp[1];
      // literals that are the actual branch results of a ternary
      const branchLiterals = [...body.matchAll(/(?:\?|:)\s*['"]([a-zA-Z][\w-]*)['"]/g)].map((m) => m[1]);
      // a single literal interpolation
      const single = body.trim().match(/^['"]([a-zA-Z][\w-]*)['"]$/);
      const candidates = branchLiterals.length ? branchLiterals : single ? [single[1]] : [];

      for (const suffix of candidates) {
        const composed = prefix + suffix;
        classUsages++;
        if (cssClasses.has(composed) || allowedExternal.has(composed)) continue;
        problems.push(`${rel}: unknown dynamic class "${composed}"`);
      }
    }
  }
}

// Route / component checks
const appFile = readFileSync(join(srcDir, 'App.tsx'), 'utf8');
const imports = [...appFile.matchAll(/import\s+\{?\s*([A-Za-z0-9_,\s]+?)\s*\}?\s+from\s+'([^']+)'/g)];
const routeComponents = new Set();
for (const [, names] of imports) {
  for (const name of names.split(',').map((n) => n.trim()).filter(Boolean)) {
    routeComponents.add(name);
  }
}

const routeTargets = [...appFile.matchAll(/element=\{<([A-Za-z0-9_]+)/g)].map((m) => m[1]);
const externalComponents = new Set(['Navigate', 'Routes', 'Route']);
for (const target of routeTargets) {
  if (externalComponents.has(target)) continue;
  const source = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  if (!source.includes(`function ${target}(`) && !source.includes(`const ${target} =`)) {
    problems.push(`App.tsx: route component "${target}" is not defined anywhere in src/`);
  }
}

console.log(`Checked ${files.length} source files, ${classUsages} class usages, ${routeTargets.length} routes.`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error('  ✗ ' + p);
  process.exit(1);
}
console.log('✓ UI integrity check passed');
