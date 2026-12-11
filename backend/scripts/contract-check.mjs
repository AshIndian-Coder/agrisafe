// Deep contract checker: compares frontend request bodies/query params against
// backend DTO records + validation annotations.
//
// Catches:
//   - frontend sends a field the DTO does not have  (silently dropped)
//   - frontend omits a field the DTO marks @NotBlank (HTTP 400)
//   - frontend sends a query param the endpoint does not accept
//
// Run: node scripts/contract-check.mjs  (from AGRISAFE/backend)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const javaRoot = join(root, 'src/main/java/com/agro/trace');
const frontRoot = join(root, '..', 'frontend', 'src');

function walk(dir, test) {
  const out = [];
  let entries;
  try { entries = readdirSync(dir); } catch { return out; }
  for (const e of entries) {
    const full = join(dir, e);
    if (statSync(full).isDirectory()) out.push(...walk(full, test));
    else if (test(e)) out.push(full);
  }
  return out;
}

const allJava = walk(javaRoot, (f) => f.endsWith('.java'));
const javaByName = new Map();
for (const f of allJava) javaByName.set(f.split(/[\\/]/).pop().replace('.java', ''), f);

// ─── Parse DTO records ───
function parseDto(className) {
  const file = javaByName.get(className);
  if (!file) return null;
  const src = readFileSync(file, 'utf8');
  const rec = src.match(/public\s+record\s+\w+\s*\(([\s\S]*?)\)\s*\{\s*\}/);
  if (!rec) return null;

  const body = rec[1];
  const fields = [];
  // split top-level params on commas (records here are flat)
  const parts = body.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    // required = @NotBlank / @NotNull present
    const required = /@(NotBlank|NotNull)\b/.test(part);
    const nameMatch = part.match(/(\w+)\s*[,)]?\s*$/);
    if (!nameMatch) continue;
    // strip annotations
    const clean = part.replace(/@\w+(\([^)]*\))?\s*/g, '').trim();
    const field = clean.match(/([A-Za-z_]\w*)\s*$/);
    if (!field) continue;
    fields.push({ name: field[1], required });
  }
  return { file: relative(root, file), fields };
}

// ─── Parse controllers ───
const controllers = allJava.filter((f) => f.endsWith('Controller.java'));
const endpoints = [];

for (const file of controllers) {
  const src = readFileSync(file, 'utf8');
  const baseMatch = src.match(/@RequestMapping\(\s*(?:value\s*=\s*)?"([^"]+)"/);
  const base = baseMatch ? baseMatch[1] : '';

  // split into method chunks by annotation
  const methodRe = /@(Get|Post|Put|Delete|Patch)Mapping(?:\(([^)]*)\))?\s*(?:@[\w.]+(?:\([^)]*\))?\s*)*public\s+([\s\S]*?)\{/g;
  let m;
  while ((m = methodRe.exec(src))) {
    const verb = m[1].toUpperCase();
    let sub = '';
    if (m[2]) {
      const vm = m[2].match(/"([^"]*)"/);
      sub = vm ? vm[1] : '';
    }
    const sig = m[3];

    const bodyDto = sig.match(/@RequestBody\s+(?:@Valid\s+)?(\w+)/)?.[1] ?? null;
    const reqParams = [...sig.matchAll(/@RequestParam(?:\([^)]*\))?\s+(?:@?\w+\s+)?(\w+)/g)].map((x) => x[1]);
    const pathVars = [...sig.matchAll(/@PathVariable(?:\([^)]*\))?\s+(?:@?\w+\s+)?(\w+)/g)].map((x) => x[1]);

    endpoints.push({
      verb,
      path: (base + sub).replace(/\/+/g, '/').replace(/\/$/, '') || '/',
      bodyDto,
      reqParams,
      pathVars,
      file: relative(root, file),
    });
  }
}

// ─── Parse frontend calls ───
const frontFiles = walk(frontRoot, (f) => /\.(ts|tsx)$/.test(f) && !f.includes('core/api.ts'));
const calls = [];

function topLevelKeys(objLiteral) {
  const keys = new Set();
  let depth = 0;
  let i = 0;
  let keyStart = -1;
  let inKey = false;
  const buf = [];
  while (i < objLiteral.length) {
    const ch = objLiteral[i];
    if (ch === '{' || ch === '[' || ch === '(') {
      depth++;
      if (depth === 1) { inKey = true; keyStart = i + 1; }
      i++;
      continue;
    }
    if (ch === '}' || ch === ']' || ch === ')') {
      depth--;
      if (depth === 1) {
        const raw = objLiteral.slice(keyStart, i).trim();
        if (raw && !raw.startsWith('...')) {
          const km = raw.match(/^([A-Za-z_$][\w$]*)\s*[:,]/);
          if (km) keys.add(km[1]);
          else if (/^[A-Za-z_$][\w$]*$/.test(raw)) keys.add(raw); // shorthand
          else keys.add('?' + raw.split('\n')[0].slice(0, 40));
        }
        inKey = false;
      }
      i++;
      continue;
    }
    if (depth === 1 && ch === ',') {
      const raw = objLiteral.slice(keyStart, i).trim();
      if (raw && !raw.startsWith('...')) {
        const km = raw.match(/^([A-Za-z_$][\w$]*)\s*[:,]/);
        if (km) keys.add(km[1]);
        else if (/^[A-Za-z_$][\w$]*$/.test(raw)) keys.add(raw);
        else keys.add('?' + raw.split('\n')[0].slice(0, 40));
      }
      inKey = true;
      keyStart = i + 1;
      i++;
      continue;
    }
    i++;
  }
  return [...keys];
}

function extractOption(source, callIdx, name) {
  // find `name: {` after the call and return the balanced object literal
  const idx = source.indexOf(name, callIdx);
  if (idx === -1) return null;
  const braceStart = source.indexOf('{', idx);
  if (braceStart === -1) return null;
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(braceStart + 1, i);
    }
  }
  return null;
}

for (const file of frontFiles) {
  const src = readFileSync(file, 'utf8');
  const re = /api\.(get|post|put|delete)\s*(?:<[^>]*>)?\s*\(\s*[`'"]([^`'"]+)[`'"]/g;
  let m;
  while ((m = re.exec(src))) {
    const verb = m[1].toUpperCase();
    const rawPath = m[2];
    const path = rawPath.replace(/\$\{[^}]*\}/g, ':param');
    const body = verb === 'get' || verb === 'delete' ? null : extractOption(src, m.index, 'body');
    const query = extractOption(src, m.index, 'query');
    calls.push({
      verb,
      path,
      rawPath,
      bodyKeys: body ? topLevelKeys(body) : [],
      bodyRaw: body,
      queryKeys: query ? topLevelKeys(query) : [],
      file: relative(frontRoot, file),
    });
  }
}

// ─── Match ───
const norm = (p) => p.replace(/^\/api\/v1/, '').replace(/\/:param/g, '/:p').replace(/\/$/, '') || '/';
const normP = (p) => p.replace(/:p\b/g, ':param');

function matchEndpoint(call) {
  const cp = normP(norm(call.path));
  for (const e of endpoints) {
    if (e.verb !== call.verb) continue;
    const a = normP(norm(e.path)).split('/');
    const b = cp.split('/');
    if (a.length !== b.length) continue;
    if (a.every((seg, i) => seg === b[i] || /^\{.*\}$/.test(seg) || b[i] === ':param')) return e;
  }
  return null;
}

const problems = [];
let checked = 0;

for (const call of calls) {
  const ep = matchEndpoint(call);
  if (!ep) {
    problems.push(`${call.file}: ${call.verb} ${call.rawPath} — no matching backend endpoint`);
    continue;
  }
  checked++;

  // ── body fields ──
  if (ep.bodyDto && call.bodyKeys.length) {
    const dto = parseDto(ep.bodyDto);
    if (dto) {
      const dtoNames = new Set(dto.fields.map((f) => f.name));
      for (const k of call.bodyKeys) {
        if (k.startsWith('?') || k.startsWith('...')) continue; // dynamic/spread
        if (!dtoNames.has(k)) {
          problems.push(
            `${call.file}: ${call.verb} ${call.rawPath}\n    sends "${k}" but ${ep.bodyDto} has no such field ` +
              `(fields: ${[...dtoNames].join(', ')})`,
          );
        }
      }
      const sent = new Set(call.bodyKeys);
      for (const f of dto.fields) {
        if (f.required && !sent.has(f.name) && !call.bodyKeys.some((k) => k.startsWith('?'))) {
          problems.push(
            `${call.file}: ${call.verb} ${call.rawPath}\n    omits REQUIRED "${f.name}" from ${ep.bodyDto} ` +
              `(@NotBlank/@NotNull) — backend will return HTTP 400`,
          );
        }
      }
    } else {
      problems.push(`${call.file}: ${call.verb} ${call.rawPath} — DTO ${ep.bodyDto} not found on disk`);
    }
  } else if (!ep.bodyDto && call.bodyKeys.length && call.bodyKeys.some((k) => !k.startsWith('?'))) {
    problems.push(
      `${call.file}: ${call.verb} ${call.rawPath}\n    sends a body (${call.bodyKeys.join(', ')}) but the endpoint takes no @RequestBody`,
    );
  }

  // ── query params ──
  if (call.queryKeys.length && !call.queryKeys.every((k) => k.startsWith('?'))) {
    const accepted = new Set(ep.reqParams);
    for (const k of call.queryKeys) {
      if (k.startsWith('?')) continue;
      if (!accepted.has(k)) {
        problems.push(
          `${call.file}: ${call.verb} ${call.rawPath}\n    sends query param "${k}" but the endpoint accepts ` +
            `[${ep.reqParams.join(', ') || 'none'}]`,
        );
      }
    }
  }
}

console.log(`Backend endpoints : ${endpoints.length}`);
console.log(`Frontend calls    : ${calls.length}`);
console.log(`Matched & checked : ${checked}\n`);

if (problems.length === 0) {
  console.log('✓ No request-shape mismatches between frontend and backend.');
} else {
  console.error(`✗ ${problems.length} contract problem(s):\n`);
  for (const p of problems) console.error('  • ' + p);
  console.error('');
}
process.exit(problems.length ? 1 : 0);
