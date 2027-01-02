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

// Internal specifiers: `sparklet/*` alias or relative `./` `../` paths. Bare
// side-effect imports (`import 'x'`) and `require()` run through the same
// capture; external packages fall through the filter in readImports.
// [内部路径：sparklet/* 别名或相对 ./ ../ 路径；裸副作用导入与 require() 走同一捕获，
//  外部包在 readImports 中被过滤掉]
const IMPORT_RE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)(['"])([^'"]+)\1/g;

/** Read one file's internal imports [读取单个文件的内部 import] */
function readImports(file) {
  const rel = path.relative(SRC, file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');
  const hits = [];
  IMPORT_RE.lastIndex = 0;
  let m;
  while ((m = IMPORT_RE.exec(text)) !== null) {
    const spec = m[2];
    let target;
    if (spec.startsWith('sparklet/')) {
      target = spec.slice('sparklet/'.length);
    } else if (spec.startsWith('.')) {
      target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
    } else {
      continue; // external package [外部包]
    }
    hits.push({ target, index: m.index });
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

/** Module = up to three path segments; declared domains and the assembly points each collapse into one logical module [模块 = 最多三段路径；域与装配点各自收成单个逻辑模块] */
function moduleOf(rel) {
  if (assemblyRules.some((re) => re.test(rel))) return 'assembly';
  for (const domain of rules.domains ?? []) {
    if (rel === domain || rel.startsWith(`${domain}/`)) return domain;
  }
  const parts = rel.split('/');
  const dirs = parts.slice(0, Math.min(3, parts.length - 1));
  if (dirs.length === 0) return rel;
  return dirs.join('/');
}

/** Apply the compiled layer rules from the config [按配置中顺序匹配的层规则取层号] */
function layerOf(rel) {
  for (const rule of compiledLayers) {
    if (rule.re.test(rel)) return rule.layer;
  }
  return null;
}

/** Human-readable name of the matched layer, for violation text [匹配层的语义名，用于可读报错] */
function layerNameOf(rel) {
  for (const rule of compiledLayers) {
    if (rule.re.test(rel)) return rule.name;
  }
  return null;
}

/** Parent directory of a relative path [相对路径的父目录] */
function dirOf(rel) {
  const i = rel.lastIndexOf('/');
  return i < 0 ? '' : rel.slice(0, i);
}

/** True when `to` lives in a strict ancestor directory of `from` [to 的目录是否为 from 目录的严格前缀] */
function isAncestorDir(to, from) {
  const toDir = dirOf(to);
  if (!toDir) return false;
  return dirOf(from).startsWith(toDir + '/');
}

/** Abort on a broken rules file: the checker must fail closed, never check nothing [规则文件坏了就中止：宁可报错也不静默放过] */
function failRules(message) {
  console.error(`[check-layering] invalid rules: ${message}`);
  process.exit(2);
}

// Contract file kinds. Only `-downstream` / `-upstream` are legal landings for
// non-lateral cross-module imports; `-lateral` is additionally legal for a
// same-layer edge, but only when registered in the permits table.
// [契约文件种类：向下/向上是普通跨模块合法落点；lateral 只对登记过的同层边生效]
const CONTRACT_FILE_RE = /-(downstream|upstream)\.tsx?$/;
const LATERAL_FILE_RE = /-lateral\.tsx?$/;
const ANY_CONTRACT_FILE_RE = /-(downstream|upstream|lateral)\.tsx?$/;

/** Contracts above this many runtime exports are suspiciously broad [契约 runtime 导出上限，超过即告警] */
const CONTRACT_RUNTIME_CAP = 12;

if (!fs.existsSync(RULES_PATH)) failRules(`missing rules file: ${RULES_PATH}`);
let rules;
try {
  rules = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'));
} catch (err) {
  failRules(`cannot read ${RULES_PATH}: ${err.message}`);
}
if (!Array.isArray(rules.layers) || rules.layers.length === 0) failRules('`layers` must be a non-empty array');
const compiledLayers = rules.layers.map((rule, i) => {
  if (typeof rule.match !== 'string' || rule.match.length === 0) failRules(`layers[${i}].match must be a non-empty string`);
  if (!Number.isInteger(rule.layer) || rule.layer < 0) failRules(`layers[${i}].layer must be a non-negative integer`);
  let re;
  try {
    re = new RegExp(rule.match);
  } catch (err) {
    failRules(`layers[${i}].match is not a valid RegExp: ${err.message}`);
  }
  return { re, layer: rule.layer, name: rule.name ?? `L${rule.layer}` };
});

if (!Array.isArray(rules.assemblyPoints ?? [])) failRules('`assemblyPoints` must be an array');
const assemblyRules = (rules.assemblyPoints ?? []).map((pattern, i) => {
  if (typeof pattern !== 'string' || pattern.length === 0) failRules(`assemblyPoints[${i}] must be a non-empty string`);
  try {
    return new RegExp(pattern);
  } catch (err) {
    failRules(`assemblyPoints[${i}] is not a valid RegExp: ${pattern}: ${err.message}`);
  }
});

// Unified permit table [统一许可表：一张表分 kind，删条目即撤权]
if (!Array.isArray(rules.permits ?? [])) failRules('`permits` must be an array');
const permittedLateral = new Map(); // file rel -> Set(caller module)
const exempt = new Set(); // contract-exempt patterns
const deadExportAllow = new Set(); // `<contract rel>#<export name>`
for (const [i, p] of (rules.permits ?? []).entries()) {
  if (!p || typeof p !== 'object') failRules(`permits[${i}] must be an object`);
  if (p.kind === 'contract-exempt') {
    if (typeof p.match !== 'string' || p.match.length === 0) failRules(`permits[${i}].match must be a non-empty string`);
    try {
      new RegExp(p.match);
    } catch (err) {
      failRules(`permits[${i}].match is not a valid RegExp: ${err.message}`);
    }
    exempt.add(p.match);
  } else if (p.kind === 'dead-export') {
    if (typeof p.ref !== 'string' || !/^[^#]+#[^#]+$/.test(p.ref)) failRules(`permits[${i}].ref must be "<contract rel>#<export>"`);
    deadExportAllow.add(p.ref);
  } else if (p.kind === 'lateral') {
    if (typeof p.file !== 'string' || !LATERAL_FILE_RE.test(p.file)) failRules(`permits[${i}].file must name a *-lateral.ts file`);
    if (!Array.isArray(p.callers) || p.callers.length === 0 || p.callers.some((c) => typeof c !== 'string' || c.length === 0)) {
      failRules(`permits[${i}].callers must be a non-empty array of module names`);
    }
    if (permittedLateral.has(p.file)) failRules(`permits[${i}].file listed more than once: ${p.file}`);
    permittedLateral.set(p.file, new Set(p.callers));
  } else {
    failRules(`permits[${i}].kind unknown: ${String(p.kind)}`);
  }
}

const sources = collectSources();
const edges = [];
for (const file of sources) {
  const rel = path.relative(SRC, file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');
  for (const hit of readImports(file)) {
    // Normalise `.js` specifiers to `.ts` BEFORE any lookup: file-scoped layer rules
    // end in `.ts`, so resolving the raw `.js` path silently fell through to the
    // module fallback rule and mis-scored the edge's layer.
    // [先归一化 .js→.ts 再查层：文件级层规则以 .ts 结尾，用原始 .js 会落到兜底规则、算错层]
    const target = hit.target.replace(/\.js$/, '.ts');
    edges.push({
      from: rel,
      fromModule: moduleOf(rel),
      fromProcess: processOf(rel),
      fromLayer: layerOf(rel),
      to: target,
      toModule: moduleOf(target),
      toProcess: processOf(target),
      toLayer: layerOf(target),
      typeOnly: isTypeOnly(text, hit.index),
    });
  }
}

// Fail closed: every source file and every import target must resolve to a layer.
// A null layer used to skip the direction check silently; now it aborts the run
// and names the offenders, so a new top-level root can never slip past unchecked.
// [fail-closed：源文件与 import 目标都必须能匹配到层规则；匹配不到直接报错中止，
// 不再静默跳过方向判定，新增顶层目录也逃不掉]
const unmatchedSources = [];
for (const file of sources) {
  const rel = path.relative(SRC, file).replace(/\\/g, '/');
  if (layerOf(rel) === null) unmatchedSources.push(rel);
}
const unmatchedTargets = new Map();
for (const e of edges) {
  if (e.toLayer !== null) continue;
  const exists = fs.existsSync(path.join(SRC, e.to));
  const prev = unmatchedTargets.get(e.to);
  if (!prev) unmatchedTargets.set(e.to, { from: [e.from], exists });
  else if (!prev.from.includes(e.from)) prev.from.push(e.from);
}
if (unmatchedSources.length || unmatchedTargets.size) {
  console.error('[check-layering] FAIL-CLOSED — file(s) matched no layer rule, fix scripts/layering-rules.json:');
  for (const rel of unmatchedSources) console.error(`  source  ${rel}  (no layer rule matches)`);
  for (const [target, info] of unmatchedTargets) {
    console.error(`  target  ${target}  (${info.exists ? 'no layer rule matches' : 'file not found'}; imported by ${info.from.join(', ')})`);
  }
  process.exit(2);
}

// Layer rule shadowing: a rule whose every matched file is already matched by
// ONE earlier rule can never win — an earlier broader rule silently re-layers
// everything it was meant to cover. A catch-all fallback placed AFTER specific
// rules is fine: it matches a superset, not a subset, so it is never shadowed.
// [规则遮蔽：某规则命中的全部文件已被某一条更早规则整包覆盖，它永远赢不了——
//  更宽的前序规则会静默把它该管的文件分错层。排在具体规则之后的兜底规则不算遮蔽：
//  它匹配的是超集而非子集]
const shadowedRules = [];
for (let i = 0; i < compiledLayers.length; i++) {
  const rule = compiledLayers[i];
  const matched = [];
  for (const file of sources) {
    const rel = path.relative(SRC, file).replace(/\\/g, '/');
    if (rule.re.test(rel)) matched.push(rel);
  }
  if (matched.length === 0) continue; // stale rule, matches nothing today [暂时无命中，不算遮蔽]
  const shadowedBy = compiledLayers.findIndex(
    (earlier, j) => j < i && matched.every((rel) => earlier.re.test(rel))
  );
  if (shadowedBy >= 0) shadowedRules.push({ i, rule, shadowedBy, sample: matched[0] });
}
if (shadowedRules.length) {
  console.error('[check-layering] FAIL-CLOSED — layer rule(s) shadowed by an earlier rule, fix scripts/layering-rules.json:');
  for (const { i, rule, shadowedBy, sample } of shadowedRules) {
    console.error(`  layers[${i}] /${rule.re.source}/ (${rule.name}) is shadowed by layers[${shadowedBy}] — e.g. ${sample}`);
  }
  process.exit(2);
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

/** Strip comments so prose about rules cannot trip the rules [去注释，避免文档措辞被当成违规] */
function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .filter((line) => !/^\s*\/\//.test(line))
    .join('\n');
}

// The only legal cross-module landing spots: a contract file of that module.
// Name prefixes are NOT evidence — `renderer/shared/ipc/ipc-bus.ts` starts with
// `ipc-` but is an implementation file, and depth is not evidence either.
// [唯一合法落点：该模块的契约文件。文件名前缀不算证据，目录深度也不算]

/** Count runtime exports of a contract file [统计契约的 runtime 导出数] */
function countRuntimeExports(code) {
  let n = 0;
  const blocks = code.match(/export\s*\{[^}]*\}/g) ?? [];
  for (const block of blocks) {
    for (const raw of block.slice(block.indexOf('{') + 1, block.lastIndexOf('}')).split(',')) {
      const name = raw.trim();
      if (!name || /^type\s/.test(name)) continue;
      n += 1;
    }
  }
  n += (code.match(/^\s*export\s+(?:async\s+)?(?:function|const|let|var|class|enum|abstract\s+class)\b/gm) ?? []).length;
  n += (code.match(/^\s*export\s+default\b/gm) ?? []).length;
  return n;
}

/** Top-level runtime export names of a contract [契约顶层 runtime 导出名] */
function runtimeExportNames(code) {
  const names = new Set();
  const blocks = code.match(/export\s*\{[^}]*\}/g) ?? [];
  for (const block of blocks) {
    for (const raw of block.slice(block.indexOf('{') + 1, block.lastIndexOf('}')).split(',')) {
      const entry = raw.trim();
      if (!entry || /^type\s/.test(entry)) continue;
      const asMatch = entry.match(/^[\w$]+\s+as\s+([\w$]+)$/);
      names.add(asMatch ? asMatch[1] : entry);
    }
  }
  for (const m of code.matchAll(/^\s*export\s+(?:async\s+)?(?:function|const|let|var|class|enum|abstract\s+class)\s+([\w$]+)/gm)) {
    names.add(m[1]);
  }
  for (const m of code.matchAll(/^\s*export\s+type\s+([\w$]+)\s*[<=]/gm)) names.delete(m[1]);
  return names;
}

// One full statement per match: starts at line begin, clause holds no semicolon/quote,
// so a match can never swallow the next statement's `from`.
// [一条语句一匹配，不会跨语句]
const IMPORT_STMT_RE = /(?:^|\r?\n)\s*(import|export)\s+(type\s+)?([^;'"]*?)\s+from\s+['"]([^'"]+)['"]/g;

/** Which runtime exports of each contract are actually referenced from outside [各契约 runtime 导出被外部引用情况] */
function collectContractUsage() {
  const contracts = new Map();
  for (const file of sources) {
    const rel = path.relative(SRC, file).replace(/\\/g, '/');
    if (!ANY_CONTRACT_FILE_RE.test(rel.split('/').pop())) continue;
    contracts.set(rel, {
      runtime: runtimeExportNames(stripComments(fs.readFileSync(file, 'utf8'))),
      used: new Set(),
    });
  }
  for (const file of sources) {
    const importer = path.relative(SRC, file).replace(/\\/g, '/');
    const text = stripComments(fs.readFileSync(file, 'utf8'));
    IMPORT_STMT_RE.lastIndex = 0;
    let m;
    while ((m = IMPORT_STMT_RE.exec(text)) !== null) {
      const spec = m[4];
      if (!spec.startsWith('sparklet/')) continue;
      const target = spec.slice('sparklet/'.length).replace(/\.js$/, '.ts');
      const c = contracts.get(target);
      if (!c || importer === target) continue;
      const clause = m[3].trim();
      const ns = clause.match(/^\*\s+as\s+([\w$]+)$/);
      if (ns) {
        // namespace import: NS.KEY counts as referencing export KEY [命名空间导入按 NS.KEY 记引用]
        for (const u of text.matchAll(new RegExp(`\\b${ns[1]}\\.([\\w$]+)`, 'g'))) c.used.add(u[1]);
        continue;
      }
      if (/^\*$/.test(clause)) {
        for (const n of c.runtime) c.used.add(n);
        continue;
      }
      const braces = clause.match(/^\{([\s\S]*)\}$/);
      if (!braces) continue;
      for (const raw of braces[1].split(',')) {
        const entry = raw.trim().replace(/^type\s+/, '');
        if (!entry) continue;
        const asMatch = entry.match(/^([\w$]+)\s+as\s+[\w$]+$/);
        c.used.add(asMatch ? asMatch[1] : entry);
      }
    }
  }
  return contracts;
}

/** True when a same-layer cross-module edge lands on a whitelisted lateral contract [同层跨模块边落在已登记白名单的 lateral 契约上] */
function isPermittedLateral(e) {
  if (e.fromLayer === null || e.toLayer === null || e.toLayer !== e.fromLayer) return false;
  if (!LATERAL_FILE_RE.test(e.to.split('/').pop())) return false;
  const callers = permittedLateral.get(e.to);
  return !!callers && callers.has(e.fromModule);
}

/** Rule evaluation: returns violations [规则评估，返回违规清单] */
function evaluate(list) {
  const out = [];
  const warnings = [];
  const zeroRuntime = rules.zeroRuntimeRoots ?? [];

  for (const e of list) {
    // 1. Cross-process references are forbidden outright [跨进程引用一律禁止]
    if (e.fromProcess !== e.toProcess && e.toProcess !== 'shared') {
      out.push({ kind: 'cross-process', edge: e, detail: `${e.fromProcess} 引用 ${e.toProcess}` });
      continue;
    }
    // 2. Non-downward references across modules [跨模块非向下引用]
    // One direction law: strict downward only. Upward is never exempt.
    // Same-layer has exactly ONE sanctioned route: landing on the provider's
    // `*-lateral.ts` that is registered in permits.lateral with this caller module.
    // [唯一方向铁律：只许严格向下。向上永无豁免；平级只有一条路——落在提供方登记进 permits.lateral 的 lateral 契约上]
    if (
      e.fromModule !== e.toModule &&
      e.fromLayer !== null &&
      e.toLayer !== null &&
      e.toLayer >= e.fromLayer
    ) {
      const upward = e.toLayer > e.fromLayer;
      if (upward || !isPermittedLateral(e)) {
        const dir = upward ? '向上' : '平级';
        const fromName = layerNameOf(e.from) ?? `L${e.fromLayer}`;
        const toName = layerNameOf(e.to) ?? `L${e.toLayer}`;
        out.push({ kind: 'upward', edge: e, detail: `${fromName} → ${toName}（${dir}）` });
        continue;
      }
    }
    // 3. Intra-module upward: inside one module's tree, depend only downward;
    // a child reaching back to its parent/ancestor dir is the same sin as upward.
    // This applies to the assembly module too, now that its points collapse into one module.
    // [模块内向上：同一模块目录树内只许向下，子目录回引父/祖先目录与跨模块向上同罪；装配模块同样适用]
    if (
      e.fromModule === e.toModule &&
      !isExemptTarget(e.to, exempt) &&
      isAncestorDir(e.to, e.from)
    ) {
      out.push({ kind: 'intra-module-upward', edge: e, detail: `${e.fromModule} 内子目录回引父目录` });
      continue;
    }
    // 4. Reaching inside a module without its contract file [绕过契约伸手进内部]
    // Legal landings: the module's own `-downstream` / `-upstream` contract file,
    // a whitelisted `-lateral.ts` for same-layer edges, or a contract-exempt target.
    // The assembly module is the one caller exempt from the landing rule: it wires
    // any lower module directly, its fan-out is its job.
    // [合法落点：契约文件、同层登记过的 lateral 契约、契约豁免落点；装配模块是唯一免落点的调用方，向下自由接线]
    if (
      e.fromModule !== e.toModule &&
      e.fromModule !== 'assembly' &&
      !isExemptTarget(e.to, exempt)
    ) {
      const file = e.to.split('/').pop();
      if (!CONTRACT_FILE_RE.test(file) && !isPermittedLateral(e)) {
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

  // 5b. Contract hygiene: a contract is a curated list, never a re-export pass-through
  // [契约卫生：契约是精选清单，不是转发通道]
  for (const file of sources) {
    const rel = path.relative(SRC, file).replace(/\\/g, '/');
    const base = rel.split('/').pop();
    const isContract = ANY_CONTRACT_FILE_RE.test(base);
    const isTypes = rel.startsWith('shared/types/');
    if (!isContract && !isTypes) continue;
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    if (/export\s+\*/.test(code)) {
      out.push({ kind: 'contract-fat', file: rel, detail: '禁 export *，必须逐项列名' });
    }
    if (isContract) {
      const runtime = countRuntimeExports(code);
      if (runtime > CONTRACT_RUNTIME_CAP) {
        warnings.push({
          kind: 'contract-fat-warn',
          file: rel,
          detail: `${runtime} 个 runtime export 超过上限 ${CONTRACT_RUNTIME_CAP}`,
        });
      }
      // Downstream and lateral contracts are declarations, not implementations. A real
      // function body / class / arrow function / default export means the
      // logic leaked into the API surface and must sink into an impl file.
      // Upstream is exempt: it is the emitter itself.
      // [downstream 与 lateral 契约只许声明，不许实现：函数体/类/箭头函数/default 导出都算实现，
      //  必须下沉到内部实现文件；upstream 是 emitter 本体，属唯一特例]
      if (
        (/-downstream\.tsx?$/.test(base) || LATERAL_FILE_RE.test(base)) &&
        (/export\s+(?:async\s+)?function\b/.test(code) ||
          /export\s+(?:abstract\s+)?class\b/.test(code) ||
          /export\s+(?:const|let|var)\s+[\w$]+\s*=\s*(?:async\s*)?\(/.test(code) ||
          /export\s+(?:const|let|var)\s+[\w$]+\s*=\s*function\b/.test(code) ||
          /export\s+default\b/.test(code))
      ) {
        out.push({ kind: 'contract-implementation', file: rel, detail: 'downstream/lateral 契约禁实现，只许 re-export / type / getter 门面' });
      }
    }
  }

  // 5c. Contract surface: an export nobody imports across modules is dead API surface.
  // Yellow warning only — never blocks. Deliberate long-lived entries live in
  // rules.permits as `{ kind: 'dead-export', ref: '<contract rel>#<export>' }`.
  // [契约表面：无人跨模块引用的 runtime export 视为闲置表面，只告警不阻断；
  //  刻意保留的入口登记在 permits 的 dead-export 条目]
  const surfaceAllow = deadExportAllow;
  for (const [rel, info] of collectContractUsage()) {
    const dead = [...info.runtime].filter((n) => !info.used.has(n) && !surfaceAllow.has(`${rel}#${n}`)).sort();
    if (dead.length) {
      warnings.push({
        kind: 'contract-dead-warn',
        file: rel,
        detail: `${dead.length} 个 runtime export 无人跨模块引用: ${dead.join(', ')}`,
      });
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

  // 7. Directory-level cycles are forbidden outright [目录级循环依赖入宪为禁]
  // A cycle means two directories co-own each other's jobs; the fix is to sink
  // the shared foundation, not to hide the loop. Same-directory edges are
  // ignored: a cycle must span at least two directories to count, and
  // file-level cycles inside one directory are ESM-internal, not architecture.
  // [环即两个目录互相持有对方职责；解法是下沉公共地基，不是把环藏起来。
  //  同目录边不算数：环必须跨至少两个目录；单目录内的文件级环属 ESM 内部事务]
  {
    const nodes = new Set();
    const g = new Map();
    for (const e of list) {
      const a = dirOf(e.from);
      const b = dirOf(e.to);
      if (!a || !b || a === b) continue;
      nodes.add(a);
      nodes.add(b);
      if (!g.has(a)) g.set(a, new Set());
      g.get(a).add(b);
    }
    // Iterative Tarjan SCC [迭代式 Tarjan 强连通分量]
    const idx = new Map();
    const low = new Map();
    const onStack = new Set();
    const stack = [];
    let counter = 0;
    const sccs = [];
    const strong = (v) => {
      const work = [[v, 0]];
      while (work.length) {
        const frame = work[work.length - 1];
        const u = frame[0];
        if (frame[1] === 0) {
          idx.set(u, counter);
          low.set(u, counter);
          counter += 1;
          stack.push(u);
          onStack.add(u);
        }
        const nbrs = [...(g.get(u) ?? [])];
        let advanced = false;
        for (let i = frame[1]; i < nbrs.length; i++) {
          const w = nbrs[i];
          if (!idx.has(w)) {
            frame[1] = i + 1;
            work.push([w, 0]);
            advanced = true;
            break;
          }
          if (onStack.has(w)) low.set(u, Math.min(low.get(u), idx.get(w)));
        }
        if (advanced) continue;
        if (low.get(u) === idx.get(u)) {
          const c = [];
          let x;
          do {
            x = stack.pop();
            onStack.delete(x);
            c.push(x);
          } while (x !== u);
          if (c.length > 1) sccs.push(c);
        }
        work.pop();
        if (work.length) {
          const parent = work[work.length - 1][0];
          low.set(parent, Math.min(low.get(parent), low.get(u)));
        }
      }
    };
    for (const n of nodes) {
      if (!idx.has(n)) strong(n);
    }
    for (const c of sccs) {
      const dirs = [...c].sort();
      out.push({ kind: 'cycle', file: dirs.join(' <-> '), detail: `${dirs.length} 个目录形成循环依赖，须下沉公共地基` });
    }
  }

  // Deduplicate: one (kind, from, to) triple counts once even with repeated imports [去重：同一违规对只计一次]
  const seen = new Set();
  const unique = out.filter((v) => {
    const k = keyOf(v);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { violations: unique, warnings };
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

const { violations, warnings } = evaluate(edges);

if (mode === '--baseline') {
  const list = violations.map((v) => ({ key: keyOf(v), kind: v.kind, at: v.edge ? `${v.edge.from} -> ${v.edge.to}` : v.file }));
  fs.writeFileSync(BASELINE_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), total: list.length, items: list }, null, 2), 'utf8');
  console.log(`[check-layering] baseline written: ${list.length} known violation(s) -> scripts/layering-baseline.json`);
  if (warnings.length) console.log(`[check-layering] ${warnings.length} warning(s) not baselined: ${warnings.map((w) => w.file).join(', ')}`);
  process.exit(0);
}

const baseline = fs.existsSync(BASELINE_PATH)
  ? new Set(JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')).items.map((i) => i.key))
  : new Set();

const REPORT_PATH = path.join(ROOT, 'scripts/layering-report.txt');

const fresh = violations.filter((v) => !baseline.has(keyOf(v)));
const byKind = new Map();
for (const v of fresh) byKind.set(v.kind, (byKind.get(v.kind) ?? 0) + 1);

const order = { 'cross-process': 0, upward: 1, 'intra-module-upward': 2, 'runtime-in-types': 3, 'contract-fat': 4, 'contract-implementation': 5, 'no-contract': 6, 'emitter-drift': 7, cycle: 8 };
fresh.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));

const lines = [
  `# new=${fresh.length} known=${baseline.size} total=${violations.length}`,
  ...Array.from(byKind).map(([kind, count]) => `# ${kind}: ${count}`),
  ...fresh.map((v) => `[${v.kind}] ${v.edge ? `${v.edge.from} -> ${v.edge.to}` : v.file} | ${v.detail}`),
  ...warnings.map((w) => `[warn:${w.kind}] ${w.file} | ${w.detail}`),
];
fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');

for (const w of warnings) console.warn(`[check-layering][warn] ${w.file} | ${w.detail}`);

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
