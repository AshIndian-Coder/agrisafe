// Extract every backend endpoint + every frontend API call, then diff them.
// Run: node scripts/api-diff.mjs  (from AGRISAFE/backend)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const backendJava = join(root, 'src/main/java/com/agro/trace');
const frontendSrc = join(root, '..', 'frontend', 'src');

function walk(dir, test) {
  const out = [];
  if (!dir) return out;
  let entries;
  try { entries = readdirSync(dir); } catch { return out; }
  for (const e of entries) {
    const full = join(dir, e);
    if (statSync(full).isDirectory()) out.push(...walk(full, test));
    else if (test(e)) out.push(full);
  }
  return out;
}

// ─── Backend endpoints ───
const controllers = walk(backendJava, (f) => f.endsWith('Controller.java'));
const endpoints = [];

for (const file of controllers) {
  const src = readFileSync(file, 'utf8');
  const cls = src.match(/class\s+(\w+Controller)/)?.[1] ?? '?';
  // class-level base path
  const baseMatch = src.match(/@RequestMapping\(\s*(?:value\s*=\s*)?"([^"]+)"/);
  const base = baseMatch ? baseMatch[1] : '';

  // method-level mappings, paired with the HTTP verb.
  // The annotation may carry extra attributes (produces, consumes, params …),
  // so take the first quoted string inside the parentheses rather than
  // requiring the closing paren right after it.
  const re = /@(Get|Post|Put|Delete|Patch)Mapping(?:\(([^)]*)\))?/g;
  let m;
  while ((m = re.exec(src))) {
    const verb = m[1].toUpperCase();
    let sub = '';
    if (m[2]) {
      const vm = m[2].match(/"([^"]*)"/);
      sub = vm ? vm[1] : '';
    }
    endpoints.push({
      verb,
      path: (base + sub).replace(/\/+/g, '/').replace(/\/$/, '') || '/',
      file: relative(root, file),
      cls,
    });
  }
}

// ─── Frontend API calls ───
const frontFiles = walk(frontendSrc, (f) => /\.(ts|tsx)$/.test(f) && !f.includes('core/api.ts'));
const calls = [];
const callRe = /api\.(get|post|put|delete)\s*(?:<[^>]*>)?\s*\(\s*[`'"]([^`'"]+)[`'"]/g;

for (const file of frontFiles) {
  const src = readFileSync(file, 'utf8');
  let m;
  while ((m = callRe.exec(src))) {
    const verb = m[1].toUpperCase();
    let p = m[2];
    // strip interpolation so /lots/${id} -> /lots/:
    p = p.replace(/\$\{[^}]*\}/g, ':param');
    calls.push({ verb, path: p, file: relative(frontendSrc, file) });
  }
}

// ─── Raw URL usages (e.g. <img src="/api/v1/qr/..."/>) ───
const rawCalls = [];
for (const file of frontFiles) {
  const src = readFileSync(file, 'utf8');
  const re = /["'`](\/api\/v1\/[^"'`\s]*)/g;
  let m;
  while ((m = re.exec(src))) {
    let p = m[1].replace(/\$\{[^}]*\}/g, ':param');
    rawCalls.push({ verb: 'GET', path: p, file: relative(frontendSrc, file) });
  }
}
calls.push(...rawCalls);

// ─── Normalise ───
const norm = (p) =>
  p
    .replace(/^\/api\/v1/, '')
    .replace(/^v1/, '')
    .replace(/\/:param/g, '/:p')
    .replace(/\/$/, '') || '/';

const normParam = (p) => p.replace(/:p\b/g, ':param');

const backendSet = new Set(endpoints.map((e) => `${e.verb} ${normParam(norm(e.path))}`));
// a backend path template with {id} also matches frontend :param
const backendPaths = endpoints.map((e) => ({ ...e, key: normParam(norm(e.path)) }));

function matches(call) {
  const cp = normParam(norm(call.path));
  if (backendSet.has(`${call.verb} ${cp}`)) return true;
  return backendPaths.some((e) => {
    if (e.verb !== call.verb) return false;
    // compare segment by segment, allowing {x} <-> :param
    const a = e.key.split('/');
    const b = cp.split('/');
    if (a.length !== b.length) return false;
    return a.every((seg, i) => seg === b[i] || /^\{.*\}$/.test(seg) || b[i] === ':param');
  });
}

const missing = calls.filter((c) => !matches(c));

// ─── Report ───
console.log(`Backend endpoints found : ${endpoints.length} across ${controllers.length} controllers`);
console.log(`Frontend API calls found: ${calls.length} across ${frontFiles.length} files\n`);

if (missing.length === 0) {
  console.log('✓ Every frontend API call maps to a backend endpoint.');
} else {
  console.error(`✗ ${missing.length} frontend call(s) have NO backend endpoint:\n`);
  for (const m of missing) console.error(`  ${m.verb.padEnd(6)} ${m.path.padEnd(42)} ${m.file}`);
  console.error('');
}

// Unused backend endpoints (informational)
const used = new Set();
for (const c of calls) {
  const cp = normParam(norm(c.path));
  for (const e of backendPaths) {
    if (e.verb !== c.verb) continue;
    const a = e.key.split('/');
    const b = cp.split('/');
    if (a.length !== b.length) continue;
    if (a.every((seg, i) => seg === b[i] || /^\{.*\}$/.test(seg) || b[i] === ':param')) used.add(`${e.verb} ${e.key}`);
  }
}
const unused = backendPaths.filter((e) => !used.has(`${e.verb} ${e.key}`));

console.log(`\nBackend endpoints not called by the frontend (${unused.length}):`);
for (const u of unused) console.log(`  ${u.verb.padEnd(6)} ${u.path.padEnd(44)} ${u.cls}`);

process.exit(missing.length ? 1 : 0);
