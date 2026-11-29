// Signal emitter self-test [信号发射器自测]
// Verifies the T1 acceptance list: subscribe, unsubscribe, state replay, gate interception,
// non-throwing drop, strict mode, handler isolation, and the CJS/ESM split of the two builds.
// Run: node scripts/signal-selftest.cjs (after npm run build:main && npm run build:renderer)
// [验证 T1 验收清单：订阅、退订、状态回放、安检拦截、不抛丢弃、严格模式、处理器隔离，
//  以及两份产物的 CJS/ESM 形态。运行前需先完成 main 与 renderer 编译]

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const { createEmitter, createStateSignal } = require(path.join(root, 'build/src/main/signal/emitter.js'));

const checks = [];
const check = (name, fn) => {
  fn();
  checks.push(name);
};

// 1. Subscribe and emit [订阅与发射]
check('订阅收到载荷', () => {
  const reports = [];
  const sig = createEmitter(['updater:progress'], { report: (m) => reports.push(m) }, 'updater');
  const got = [];
  sig.on('updater:progress', (p) => got.push(p));
  sig.emit('updater:progress', { percent: 40 });
  assert.deepStrictEqual(got, [{ percent: 40 }]);
  assert.strictEqual(reports.length, 0, '合法事件不得触发上报');
});

// 2. Unsubscribe [退订后不再收到]
check('退订生效', () => {
  const sig = createEmitter(['a'], { report: () => {} }, 't');
  const got = [];
  const off = sig.on('a', (p) => got.push(p));
  sig.emit('a', 1);
  off();
  sig.emit('a', 2);
  assert.deepStrictEqual(got, [1]);
});

// 3. Unauthorized emit is dropped and reported, never thrown [未授权发射被丢弃并上报，不抛]
check('非法发射被拦截且不崩', () => {
  const reports = [];
  const sig = createEmitter(['a'], { report: (m) => reports.push(m) }, 't');
  assert.doesNotThrow(() => sig.emit('b', 1));
  assert.strictEqual(reports.length, 1);
  assert.match(reports[0], /安检拦截/);
  assert.match(reports[0], /b/);
});

// 4. Unauthorized subscribe is gated too [未授权订阅同样被拦截]
check('非法订阅被拦截且返回空退订', () => {
  const reports = [];
  const sig = createEmitter(['a'], { report: (m) => reports.push(m) }, 't');
  const off = sig.on('c', () => {});
  assert.strictEqual(reports.length, 1);
  assert.doesNotThrow(() => off());
});

// 5. State signal replays to late subscribers [状态信号向迟到订阅者回放]
check('状态回放与 get()', () => {
  const st = createStateSignal(['x'], { report: () => {} }, 't');
  st.emit('x', 7);
  const late = [];
  st.on('x', (p) => late.push(p));
  assert.deepStrictEqual(late, [7]);
  assert.strictEqual(st.get('x'), 7);
  assert.strictEqual(st.get('y'), undefined);
});

// 6. Strict mode throws (dev) [严格模式下违规抛错（dev 分支）]
check('严格模式抛错', () => {
  const sig = createEmitter(['a'], { strict: true, report: () => {} }, 't');
  assert.throws(() => sig.emit('b', 1), /安检拦截/);
});

// 7. One broken handler must not stop the others [单个处理器抛错不影响其余]
check('处理器隔离', () => {
  const sig = createEmitter(['e'], { report: () => {} }, 't');
  const order = [];
  sig.on('e', () => {
    throw new Error('boom');
  });
  sig.on('e', () => order.push('second'));
  assert.doesNotThrow(() => sig.emit('e', 1));
  assert.deepStrictEqual(order, ['second']);
});

// 8. Build formats: main = CJS, renderer = ESM, shared/types = zero runtime [产物形态]
check('产物形态 CJS / ESM / 零 runtime', () => {
  const mainOut = fs.readFileSync(path.join(root, 'build/src/main/signal/emitter.js'), 'utf8');
  const rendererOut = fs.readFileSync(path.join(root, 'build/src/renderer/shared/signal/emitter.js'), 'utf8');
  const typesOut = fs.readFileSync(path.join(root, 'build/src/shared/types/signal.js'), 'utf8');
  assert.match(mainOut, /exports\.createEmitter\s*=/, '主进程产物必须是 CommonJS');
  assert.match(rendererOut, /export function createEmitter/, '渲染进程产物必须是 ESM');
  assert.doesNotMatch(typesOut, /\bfunction\b|\bconst\b|\blet\b|\bclass\b/, 'shared/types 产物不得含运行时代码');
});

// 9. The two implementations stay byte-identical below the header comment block [两份实现正文一致]
check('两份 emitter 正文一致', () => {
  const read = (rel) => {
    const lines = fs.readFileSync(path.join(root, rel), 'utf8').split(/\r?\n/);
    const first = lines.findIndex((line) => line.startsWith('import '));
    assert.ok(first > 0, `${rel} 找不到 import 起始行`);
    return lines.slice(first).join('\n');
  };
  assert.strictEqual(
    read('src/main/signal/emitter.ts'),
    read('src/renderer/shared/signal/emitter.ts'),
    '两份 emitter 的正文已漂移',
  );
});

console.log(`signal selftest passed: ${checks.length}/${checks.length}`);
for (const name of checks) console.log(`  - ${name}`);
