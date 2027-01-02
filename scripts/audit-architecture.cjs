// audit-architecture.cjs
// Independent architecture audit — does NOT reuse check-layering.cjs logic.
// Checks: emitter drift, types purity, contract hygiene, import law (upward /
// sibling / contract-bypass), cycles at directory level, renderer/shared root
// edges. Reads layering-rules.json as DATA only; all judgments are local.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'layering-rules.json'), 'utf8'));

const issues = { emitter: [], typesPurity: [], contractFat: [], upward: [], sibling: [], bypass: [], preload: [], dangling: [], rootEdges: [], cycles: [] };

function toRel(p) { return path.relative(SRC, p).split(path.sep).join('/'); }

function walkTs(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkTs(full, out);
    else if (e.isFile() && /\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}
const files = walkTs(SRC);

// ---------- layer & component resolution ----------
function layerOf(rel) {
  for (const l of RULES.layers) if (new RegExp(l.match).test(rel + '/')) return l;
  for (const l of RULES.layers) if (new RegExp(l.match).test(rel)) return l;
  return null;
}
function compOf(rel) {
  const m = rel.match(/^(main|renderer|preload|shared)\/([^/]+)(\/([^/]+))?/);
  if (!m) return 'root';
  const [, proc, a, , b] = m;
  if (proc === 'main') return a ? 'main/' + a : 'main-root';
  if (proc === 'preload') return 'preload';
  if (proc === 'shared') return 'shared';
  if (a === 'welcome') return 'r-welcome';
  if (a === 'shared') return b ? 'r-shared/' + b : 'r-shared-root';
  if (a === 'app') return b ? 'r-app/' + b : 'r-app-root';
  return proc + '/' + a;
}
// Permit table lives in the constitution; read it as data so this audit can
// never drift from the checker's copy. [许可表以宪法为准：读数据而非硬编码，
// 审计器与执法器永不漂移]
const EXEMPT = (RULES.permits ?? [])
  .filter((p) => p && p.kind === 'contract-exempt')
  .map((p) => new RegExp(p.match));
const ASSEMBLY = (RULES.assemblyPoints ?? []).map((p) => new RegExp(p));
const LATERAL_CALLERS = new Map(
  (RULES.permits ?? [])
    .filter((p) => p && p.kind === 'lateral' && typeof p.file === 'string')
    .map((p) => [p.file, new Set(Array.isArray(p.callers) ? p.callers : [])])
);
function moduleOf(rel) {
  if (ASSEMBLY.some((re) => re.test(rel))) return 'assembly';
  for (const domain of RULES.domains ?? []) {
    if (rel === domain || rel.startsWith(`${domain}/`)) return domain;
  }
  const parts = rel.split('/');
  const dirs = parts.slice(0, Math.min(3, parts.length - 1));
  return dirs.length === 0 ? rel : dirs.join('/');
}
const isExempt = (rel) => EXEMPT.some((r) => r.test(rel));
const isContract = (rel) => /-(downstream|upstream|lateral)\.tsx?$/.test(rel);
const isDownstreamContract = (rel) => /-(downstream|upstream)\.tsx?$/.test(rel);
function isPermittedLateral(e) {
  const sL = layerOf(e.fromRel);
  const tL = layerOf(e.toRel);
  if (!sL || !tL || sL.layer !== tL.layer) return false;
  if (!/-lateral\.tsx?$/.test(e.toRel)) return false;
  const callers = LATERAL_CALLERS.get(e.toRel);
  return !!callers && callers.has(moduleOf(e.fromRel));
}

// ---------- import extraction ----------
function importsOf(text) {
  const specs = new Set();
  const reFrom = /\bfrom\s+['"]([^'"]+)['"]/g;
  let m; while ((m = reFrom.exec(text))) specs.add(m[1]);
  const reDyn = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = reDyn.exec(text))) specs.add(m[1]);
  const reBare = /\bimport\s+['"]([^'"]+)['"]/g;
  while ((m = reBare.exec(text))) specs.add(m[1]);
  const reReq = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = reReq.exec(text))) specs.add(m[1]);
  return [...specs];
}
function resolveSpec(spec, fromRel) {
  let p;
  if (spec.startsWith('sparklet/')) p = spec.slice('sparklet/'.length);
  else if (spec.startsWith('.')) p = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec));
  else return null; // external
  p = p.replace(/\.(js|mjs)$/, '');
  return p;
}

// ---------- edges ----------
const edges = []; // {fromRel, toRel, spec}
for (const f of files) {
  const rel = toRel(f);
  if (rel.endsWith('.d.ts') && !rel.includes('global.d.ts')) continue;
  const text = fs.readFileSync(f, 'utf8');
  for (const spec of importsOf(text)) {
    const t = resolveSpec(spec, rel);
    if (!t) continue;
    const target = fs.existsSync(path.join(SRC, t + '.ts')) ? t + '.ts' : (fs.existsSync(path.join(SRC, t + '.tsx')) ? t + '.tsx' : null);
    if (!target) {
      // Non-code assets (e.g. logger-manifest.json) are real files but not ts edges [非 ts 资源不算断链]
      if (fs.existsSync(path.join(SRC, t)) && !/\.(ts|tsx)$/.test(t)) continue;
      issues.dangling.push(`${rel} -> ${spec}`);
      continue;
    }
    edges.push({ fromRel: rel, toRel: target, spec });
  }
}

// ---------- A. emitter drift ----------
{
  const a = fs.readFileSync(path.join(SRC, 'main/signal/emitter.ts'), 'utf8');
  const b = fs.readFileSync(path.join(SRC, 'renderer/shared/signal/emitter.ts'), 'utf8');
  const strip = (s) => s.split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l) && !/^\s*import\b/.test(l)).map((l) => l.replace(/\s+$/, '')).join('\n');
  if (strip(a) !== strip(b)) issues.emitter.push('emitter bodies DIVERGE after stripping comments/imports');
}

// ---------- B. shared/types purity ----------
for (const f of files) {
  const rel = toRel(f);
  if (!/^shared\/types\//.test(rel)) continue;
  const text = fs.readFileSync(f, 'utf8');
  if (/\bexport\s+\* /.test(text)) issues.typesPurity.push(`${rel}: export *`);
  const re = /^[ \t]*(?:export\s+)?(const|let|var|function|class|enum|abstract\s+class)\b/m;
  if (re.test(text)) issues.typesPurity.push(`${rel}: runtime statement`);
  if (/^import\s+(?!type\b)/m.test(text)) issues.typesPurity.push(`${rel}: runtime import`);
}

// ---------- C. contract hygiene ----------
for (const f of files) {
  const rel = toRel(f);
  if (!isContract(rel)) continue;
  const text = fs.readFileSync(f, 'utf8');
  if (/export\s+\*/.test(text)) issues.contractFat.push(`${rel}: export *`);
  const n = (text.match(/^\s*export\s+(?!type\b|interface\b)/gm) || []).length;
  if (n > 12) issues.contractFat.push(`${rel}: ${n} runtime exports`);
}

// ---------- D. import law ----------
for (const e of edges) {
  const sL = layerOf(e.fromRel), tL = layerOf(e.toRel);
  const sC = compOf(e.fromRel), tC = compOf(e.toRel);
  if (sC === 'preload' && !/^shared\/types\//.test(e.toRel)) issues.preload.push(`${e.fromRel} -> ${e.toRel}`);
  if (isExempt(e.toRel)) continue;
  if (sC === tC) continue;
  if (tL && sL && tL.layer > sL.layer) issues.upward.push(`L${sL.layer}->L${tL.layer} ${e.fromRel} -> ${e.toRel}`);
  else if (tL && sL && tL.layer === sL.layer) {
    if (!isPermittedLateral(e) && !ASSEMBLY.some((r) => r.test(e.toRel)))
      issues.sibling.push(`L${sL.layer} ${e.fromRel} -> ${e.toRel}`);
  } else if (!isDownstreamContract(e.toRel) && !ASSEMBLY.some((r) => r.test(e.toRel)) && !ASSEMBLY.some((r) => r.test(e.fromRel)))
    issues.bypass.push(`${e.fromRel} -> ${e.toRel}`);
  if (/^renderer\/shared\/[^/]+$/.test(e.toRel)) issues.rootEdges.push(`${e.fromRel} -> ${e.toRel}`);
}

// ---------- E. cycles at directory level ----------
{
  const nodes = new Set(), g = new Map();
  const dirOf = (rel) => rel.replace(/\/[^/]+$/, '');
  for (const e of edges) {
    const a = dirOf(e.fromRel), b = dirOf(e.toRel);
    if (a === b) continue;
    nodes.add(a); nodes.add(b);
    if (!g.has(a)) g.set(a, new Set());
    g.get(a).add(b);
  }
  // Tarjan
  const idx = new Map(), low = new Map(), on = new Set(), stack = [];
  let counter = 0; const sccs = [];
  function strong(v) {
    const work = [[v, 0]];
    while (work.length) {
      const [u, pi] = work[work.length - 1];
      if (pi === 0) { idx.set(u, low.set(u, counter) && counter); counter++; stack.push(u); on.add(u); }
      const nbrs = [...(g.get(u) || [])];
      let advanced = false;
      for (let i = pi; i < nbrs.length; i++) {
        const w = nbrs[i];
        if (!idx.has(w)) { work[work.length - 1][1] = i + 1; work.push([w, 0]); advanced = true; break; }
        if (on.has(w)) low.set(u, Math.min(low.get(u), idx.get(w)));
      }
      if (advanced) continue;
      if (low.get(u) === idx.get(u)) {
        const c = []; let x;
        do { x = stack.pop(); on.delete(x); c.push(x); } while (x !== u);
        if (c.length > 1) sccs.push(c);
      }
      work.pop();
      if (work.length) low.set(work[work.length - 1][0], Math.min(low.get(work[work.length - 1][0]), low.get(u)));
    }
  }
  for (const n of nodes) if (!idx.has(n)) strong(n);
  for (const c of sccs) issues.cycles.push(c.sort().join('  <->  '));
}

// ---------- report ----------
let totalFiles = files.length, totalEdges = edges.length;
const order = ['emitter', 'typesPurity', 'contractFat', 'preload', 'upward', 'sibling', 'bypass', 'rootEdges', 'dangling', 'cycles'];
console.log(`\n[audit] ${totalFiles} ts files, ${totalEdges} internal import edges\n`);
let bad = 0;
for (const k of order) {
  const list = issues[k];
  bad += list.length;
  console.log(`${list.length ? 'FAIL' : 'PASS'}  ${k} (${list.length})`);
  list.slice(0, 25).forEach((x) => console.log(`      ${x}`));
  if (list.length > 25) console.log(`      ... +${list.length - 25} more`);
}
console.log(`\n[audit] verdict: ${bad === 0 ? 'CLEAN' : bad + ' finding(s)'}`);
