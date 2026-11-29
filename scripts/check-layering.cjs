// Layering checker [分层检查器]
// Reads every internal `sparklet/*` import, maps it to a layer and a module,
// then reports violations against the architecture constitution.
// [读取全部内部 sparklet/* import，映射到层与模块，按架构宪法报违规]
//
// Usage [用法]:
//   node scripts/check-layering.cjs --edges      dump the module edge table [输出模块边表]
//   node scripts/check-layering.cjs --baseline   rewrite the baseline snapshot [重写基线快照]
//   node scripts/check-layering.cjs              report violations not in the baseline [报告基线外违规]

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const RULES_PATH = path.join(ROOT, 'scripts/layering-rules.json');
const BASELINE_PATH = path.join(ROOT, 'scripts/layering-baseline.json');
const EMITTER_MAIN = 'src/main/signal/emitter.ts';
const EMITTER_RENDERER = 'src/renderer/shared/signal/emitter.ts';

/** Collect every .ts/.tsx source file under src/ [收集 src 下全部 ts 源文件] */
function collectSources(dir = SRC, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSources(full, out);
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)(['"])sparklet\/([^'"]+)\1/g;

/** Read one file's internal imports [读取单个文件的内部 import] */
function readImports(file) {
  const text = fs.readFileSync(file, 'utf8');
  const hits = [];
  IMPORT_RE.lastIndex = 0;
  let m;
  while ((m = IMPORT_RE.exec(text)) !== null) {
    hits.push({ target: m[2], index: m.index });
  }
  return hits;
}

/** True when the import sits on an `import type` line, i.e. erased at build time [判断是否类型导入，编译后被擦除] */
function isTypeOnly(text, index) {
  const lineStart = text.lastIndexOf('\n', index) + 1;
  return /^\s*import\s+type\s/.test(text.slice(lineStart, index + 1));
}

/** First path segment groups by process [由首段判定所属进程] */
function processOf(rel) {
  if (rel.startsWith('main/')) return 'main';
  if (rel.startsWith('preload/')) return 'preload';
  if (rel.startsWith('renderer/')) return 'renderer';
  return 'shared';
}

/** Module = up to three path segments, unless the path belongs to a declared domain [模块 = 最多三段路径；已声明为单一域的取域前缀] */
function moduleOf(rel) {
  for (const domain of rules.domains ?? []) {
    if (rel === domain || rel.startsWith(`${domain}/`)) return domain;
  }
  const parts = rel.split('/');
  const dirs = parts.slice(0, Math.min(3, parts.length - 1));
  if (dirs.length === 0) return rel;
  return dirs.join('/');
}

/** Apply the ordered layer rules from the config [按配置中顺序匹配的层规则取层号] */
function layerOf(rel, rules) {
  for (const rule of rules.layers) {
    if (new RegExp(rule.match).test(rel)) return rule.layer;
  }
  return null;
}

if (!fs.existsSync(RULES_PATH)) {
  console.error(`[check-layering] missing rules file: ${RULES_PATH}`);
  process.exit(2);
}
const rules = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'));

const sources = collectSources();
const edges = [];
for (const file of sources) {
  const rel = path.relative(SRC, file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');
  for (const hit of readImports(file)) {
    edges.push({
      from: rel,
      fromModule: moduleOf(rel),
      fromProcess: processOf(rel),
      fromLayer: layerOf(rel, rules),
      to: hit.target.replace(/\.js$/, '.ts'),
      toModule: moduleOf(hit.target),
      toProcess: processOf(hit.target),
      toLayer: layerOf(hit.target, rules),
      typeOnly: isTypeOnly(text, hit.index),
    });
  }
}

/** Aggregate to module pairs for the edge table [聚合为模块对] */
function edgeTable(list) {
  const map = new Map();
  for (const e of list) {
    const key = `${e.fromModule} -> ${e.toModule}`;
    const row = map.get(key) ?? { from: e.fromModule, to: e.toModule, count: 0, typeOnly: 0 };
    row.count += 1;
    if (e.typeOnly) row.typeOnly += 1;
    map.set(key, row);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.from.localeCompare(b.from));
}

/** Contract file name of one module [某模块的契约文件名前缀] */
function contractPrefix(modulePath) {
  return modulePath.split('/').pop() + '-';
}

/** Rule evaluation: returns violations [规则评估，返回违规清单] */
function evaluate(list) {
  const out = [];
  const exempt = new Set(rules.exemptFromContract ?? []);
  const zeroRuntime = rules.zeroRuntimeRoots ?? [];
  const assembly = (rules.assemblyPoints ?? []).map((p) => new RegExp(p));

  for (const e of list) {
    // 1. Cross-process references are forbidden outright [跨进程引用一律禁止]
    if (e.fromProcess !== e.toProcess && e.toProcess !== 'shared') {
      out.push({ kind: 'cross-process', edge: e, detail: `${e.fromProcess} 引用 ${e.toProcess}` });
      continue;
    }
    // 2. Upward references [向上引用]
    if (e.fromLayer !== null && e.toLayer !== null && e.toLayer > e.fromLayer) {
      out.push({ kind: 'upward', edge: e, detail: `L${e.fromLayer} 引用 L${e.toLayer}` });
      continue;
    }
    // Assembly points may wire any lower module; their fan-out is their job [装配点可自由接线到更低层]
    if (assembly.some((re) => re.test(e.from))) continue;
    // 3. Lateral private coupling: same layer, different module, no shared parent routing [同层跨模块私联]
    if (
      e.fromLayer !== null &&
      e.fromLayer === e.toLayer &&
      e.fromModule !== e.toModule &&
      !isExemptTarget(e.to, exempt)
    ) {
      out.push({ kind: 'lateral', edge: e, detail: `${e.fromModule} 与 ${e.toModule} 同层直连` });
      continue;
    }
    // 4. Reaching inside a module without its contract file [绕过契约伸手进内部]
    if (e.fromModule !== e.toModule && !isExemptTarget(e.to, exempt)) {
      const prefix = contractPrefix(e.toModule);
      const file = e.to.split('/').pop();
      const directChild = e.to.split('/').length === e.toModule.split('/').length + 1;
      if (directChild && !file.startsWith(prefix)) {
        out.push({ kind: 'no-contract', edge: e, detail: `${e.toModule} 的内部文件 ${file} 被直引` });
      }
    }
  }

  // 5. shared/types must stay purely declarative [shared/types 必须纯声明]
  for (const root of zeroRuntime) {
    for (const file of sources) {
      const rel = path.relative(SRC, file).replace(/\\/g, '/');
      if (!rel.startsWith(root)) continue;
      const text = fs.readFileSync(file, 'utf8');
      const code = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split(/\r?\n/)
        .filter((line) => !/^\s*\/\//.test(line))
        .join('\n');
      if (/\b(function|const|let|var|class|enum)\b/.test(code) && !/^\s*export\s+type/m.test(code)) {
        out.push({ kind: 'runtime-in-types', file: rel, detail: '纯类型目录出现运行时声明' });
      }
    }
  }

  // 6. The two emitters must not drift [两份 emitter 不得漂移]
  const bodyOf = (rel) => {
    const lines = fs.readFileSync(path.join(SRC, rel), 'utf8').split(/\r?\n/);
    const first = lines.findIndex((l) => l.startsWith('import '));
    return first < 0 ? '' : lines.slice(first).join('\n');
  };
  if (fs.existsSync(path.join(SRC, EMITTER_MAIN)) && fs.existsSync(path.join(SRC, EMITTER_RENDERER))) {
    if (bodyOf(EMITTER_MAIN) !== bodyOf(EMITTER_RENDERER)) {
      out.push({ kind: 'emitter-drift', file: EMITTER_MAIN, detail: '两份 emitter 正文已漂移' });
    }
  }

  // Deduplicate: one (kind, from, to) triple counts once even with repeated imports [去重：同一违规对只计一次]
  const seen = new Set();
  return out.filter((v) => {
    const k = keyOf(v);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function isExemptTarget(target, exempt) {
  for (const pattern of exempt) {
    if (target === pattern || target.startsWith(pattern.replace(/\/\*\*$/, '/')) || new RegExp(pattern).test(target)) {
      return true;
    }
  }
  return false;
}

/** Stable key for baseline comparison [基线比对的稳定键] */
function keyOf(v) {
  const at = v.edge ? `${v.edge.from}:${v.edge.to}` : `${v.file}`;
  return `${v.kind}|${at}`;
}

const mode = process.argv[2];

if (mode === '--edges') {
  const table = edgeTable(edges);
  const lines = [`edges: ${edges.length}  module-pairs: ${table.length}`, ''];
  for (const row of table) {
    lines.push(`${String(row.count).padStart(4)}  (type ${row.typeOnly})  ${row.from} -> ${row.to}`);
  }
  fs.writeFileSync(path.join(ROOT, 'scripts/layering-edges.txt'), lines.join('\n'), 'utf8');
  console.log(`[check-layering] edges=${edges.length} pairs=${table.length} -> scripts/layering-edges.txt`);
  process.exit(0);
}

const violations = evaluate(edges);

if (mode === '--baseline') {
  const list = violations.map((v) => ({ key: keyOf(v), kind: v.kind, at: v.edge ? `${v.edge.from} -> ${v.edge.to}` : v.file }));
  fs.writeFileSync(BASELINE_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), total: list.length, items: list }, null, 2), 'utf8');
  console.log(`[check-layering] baseline written: ${list.length} known violation(s) -> scripts/layering-baseline.json`);
  process.exit(0);
}

const baseline = fs.existsSync(BASELINE_PATH)
  ? new Set(JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')).items.map((i) => i.key))
  : new Set();

const REPORT_PATH = path.join(ROOT, 'scripts/layering-report.txt');

const fresh = violations.filter((v) => !baseline.has(keyOf(v)));
const byKind = new Map();
for (const v of fresh) byKind.set(v.kind, (byKind.get(v.kind) ?? 0) + 1);

const order = { 'cross-process': 0, upward: 1, 'runtime-in-types': 2, 'no-contract': 3, lateral: 4, 'emitter-drift': 5 };
fresh.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));

const lines = [
  `# new=${fresh.length} known=${baseline.size} total=${violations.length}`,
  ...Array.from(byKind).map(([kind, count]) => `# ${kind}: ${count}`),
  ...fresh.map((v) => `[${v.kind}] ${v.edge ? `${v.edge.from} -> ${v.edge.to}` : v.file} | ${v.detail}`),
];
fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');

if (fresh.length === 0) {
  console.log(`[check-layering] OK — ${violations.length} known, 0 new`);
  process.exit(0);
}

console.error(`[check-layering] ${fresh.length} NEW violation(s) (baseline ${baseline.size}):`);
for (const [kind, count] of byKind) console.error(`  ${kind}: ${count}`);
for (const v of fresh.slice(0, 20)) {
  console.error(`  [${v.kind}] ${v.edge ? `${v.edge.from} -> ${v.edge.to}` : v.file}`);
}
console.error(`  ... full list: scripts/layering-report.txt`);
process.exit(1);
