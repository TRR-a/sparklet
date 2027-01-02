# Sparklet 架构宪法

本文件是分层与依赖的最终判据。与施工单冲突时以本文件为准；与代码冲突时以代码为准，并回来修本文件。

## 1. 方向

只允许上层依赖下层。层号见 `scripts/layering-rules.json`，改层表就是改宪法，必须同步本文件。

层号语义别名（讨论与报错用名，判定仍用数字 layer）：

| layer | name |
| --- | --- |
| 0 | types |
| 1 | base |
| 2 | service |
| 3 | capability |
| 4 | orchestration |
| 5 | domain |
| 6 | window |
| 7 | assembly |
| 8 | bridge |

- `shared/types` 是 L0（types），全员可引，但零 runtime。
- `renderer/welcome` 在 L6（window），`renderer/app` 其余在 L7（assembly）。
- main 侧 L7（assembly）只有装配层：`main/ipc`、`main/lifecycle`、`main/bootstrap`、`main/index.ts`；preload 在 L8（bridge），只许引 types。

三种禁止，与层号无关：

1. **非向下**：跨模块只许严格向下。`toLayer >= fromLayer` 一律违规——向上（`toLayer > fromLayer`）**永无豁免**；平级（`toLayer === fromLayer`）只有一条合法走法：落在提供方目录下的 `[模块名]-lateral.ts`，且该文件已在 `layering-rules.json` 的 `permits` 表 `lateral` 条目里登记了调用方模块（`callers`）。未登记、登记错调用方、或把 lateral 文件用在非平级方向，一律违规。除此之外平级语义是「被依赖方应下沉」。`contract-exempt` 豁免只豁免落点，不解除方向。
2. **不许越契约**：跨模块只能 import 对方的契约文件——向下落 `[模块名]-downstream.ts` / `[模块名]-upstream.ts`，或同层、已登记的 `[模块名]-lateral.ts`。装配模块（见 §6）是唯一免契约落点的调用方。豁免清单（`permits` 的 `contract-exempt`）只管落点。
3. **模块内禁子引父**：同一模块目录树内部，依赖同样只许向下——父目录可引子目录/叶子，子目录禁止回引父目录/祖先目录的文件；同一目录内的兄弟文件可互引，但不得闭合（文件级环仍违规）。判定只看目录祖先关系，与层号无关。

## 2. 向上契约（upstream）

- 只有**实际 emit** 的发射端才建 `[模块名]-upstream.ts`，父模块只认白名单里的键。模块内自产自销的事件不算发射端、不建 upstream。
- 非法键由安检门拦截：dev 抛错、prod 打 Error 日志并丢弃。**严禁 throw 导致线上崩溃**，`strict` 只在开发装配点打开。
- 事件表里出现状态型信号（面板开关、窗口状态一类）必须同时提供 `get()`，用 `createStateSignal`。
- 两份 emitter 物理隔离：`src/main/signal/emitter.ts` 与 `src/renderer/shared/signal/emitter.ts`，正文逐字节一致，仅头注释不同，由 `check:layers` 校验。一域一份 upstream，禁止中央词表。
- emitter 只从 `main/signal/signal-downstream.ts` 取，不许直接引 `main/signal/emitter.ts`：上游契约文件也是普通模块，一样要过契约。

**upstream 契约放 L2，不放 L1，理由**：它的 `hooks.report` 要引 `main/services/logger/logger-downstream.ts`（logger 在 L1）。若把 upstream 也放 L1，它和 logger 就成了同层跨模块直连，哪怕引的是契约文件也算平级私联。放 L2 后它相对 logger 是严格向下；同时它又必须低于所有发射子模块（`updater/trigger` 在 L5），所以 L2 是唯一同时满足两条约束的层。新域照此办理：**upstream 的层号 = max(它依赖的最底层) + 1，且必须小于该域所有发射端**。

## 3. 向下契约（downstream）

- 位置：被依赖模块自己的目录下，命名 `[模块名]-downstream.ts`。
- 只能精选接口，禁止 `export *`，禁止把内部实现文件整包转出。
- 命名用**提供方词汇**，不是调用方词汇：同一能力被两个调用方需要时，不得为每个调用方开一个入口。
- 契约文件内部 import 同模块的实现文件是合法单跳，不受「越契约」限制。
- 形态：downstream 只许四种——纯 re-export、`export type` / `interface` 声明、只读 getter 门面、namespace 聚合对象（分组重排内部符号，零业务逻辑）。禁止 `export function` / `export class` / 箭头函数 / `export default` 等实现，实现必须留在内部文件。upstream 是唯一允许完整实现的契约（emitter 本体）。

## 4. 平级契约（lateral）

- 位置：提供方（被调用方）模块目录下，命名 `[模块名]-lateral.ts`。
- 只能给同层跨模块调用用，方向必须严格平级；向上永不豁免（即使用户/配置把调用方写进 `callers`，`toLayer > fromLayer` 照样报红）。向下落 lateral 也不算合法落点。
- lateral 只能 `re-export` 自己模块内部的实现（或声明类型），**禁止再从别的模块契约转出**，防横向契约链。
- 卫生规则同 downstream：禁 `export *`、禁实现（`function` / `class` / 箭头函数 / `export default`）、runtime export 上限 12、`contract-dead-warn` 适用（可登记 `dead-export`）。
- 必须登记在 `layering-rules.json` 的统一 `permits` 表里，格式：`{ "kind": "lateral", "file": "<契约相对路径>.ts", "callers": ["<调用方模块>", "..."] }`。`callers` 是模块名（`moduleOf` 的结果），不是文件路径；未登记、调用方不在 `callers` 里、重复登记同一文件，检查器一律拒绝或报红。删条目立刻失效。

## 5. 豁免

| 对象 | 理由 |
| --- | --- |
| `shared/types/**` | 全员公共底座，豁免契约要求，但必须零 runtime |
| `renderer/shared/app-info.ts` | `scripts/sync-version.cjs` 生成物，不手改 |
| `renderer/shared/global.d.ts` | 环境声明 |

这些豁免条目统一登记在 `layering-rules.json` 的 `permits` 表，`kind` 为 `contract-exempt`（旧字段 `exemptFromContract` 已撤销）。豁免清单管的是**落点**（可直引、绕过契约要求、模块内子目录回引放行），**不管方向**：跨模块平级/向上不因目标在豁免清单里而放行；平级只能走 §4 的已登记 lateral 契约。

`shared/types` 零 runtime 是硬校验，不是风格建议。原因已实测：纯类型文件被 tsc 编成 `export {};`（ESM 语法），renderer 引用无害，**main 侧 `require` 会直接 SyntaxError**。

## 6. 装配点

`main/index.ts`、`main/bootstrap/**`、`main/lifecycle/**`、`main/ipc/**` 在 `moduleOf` 里统一归成一个逻辑模块 `assembly`——同一装配模块的内部接线不再算跨模块平级：父目录引子目录、同目录兄弟互引允许；子目录回引父目录仍按 `intra-module-upward` 报红（与普通模块同规）。

装配模块对外跨模块**只许严格向下**，向上仍受约束；它是唯一免除「越契约落点」的调用方：向下接线到更低模块的内部文件不受契约落点限制；它不再是别的模块的合法落点。

## 7. 检查器

```
npm run check:layers           # 棘轮比对，有新增违规则 exit 1
npm run check:layers:baseline  # 承认当前存量，重写 baseline
npm run check:layers:edges     # 导出依赖边，供人工审图
npm run selftest:signal        # emitter 九条断言
```

判定顺序：跨进程 → 非向下（向上永无豁免；平级仅在目标为 `*-lateral.ts` 且调用方模块在 `permits.lateral.callers` 里时放行）→ 模块内向上（装配模块同样适用）→ 越契约（`fromModule === 'assembly'` 时免落点判定）→ 零 runtime → 契约卫生 → 契约表面闲置 → 两份 emitter 漂移 → 目录级循环（SCC）。同一 `(kind, from, to)` 去重；`cycle` 违规用排序后的目录串作为 `file`。

**目录级环（2027-01-02 起）**：`check-layering.cjs` 把所有跨目录 import 边建成目录图（同目录边忽略），跑迭代式 Tarjan SCC；SCC 大小 > 1 判 `cycle`（红，默认棘轮模式下新增即 exit 1），`file` 是排序后的目录串。同目录文件级环仍不判（见 §8 盲区）。`audit-architecture.cjs` 保留独立的目录级 SCC 检查（`cycles` 项），两边粒度一致、互不共享代码。

**导入捕获**：`readImports` 解析 `sparklet/*` 别名、相对路径（`./`、`../`，先归一化 `.js → .ts`）、裸副作用 import（`import '...'`）和 `require('...')`；外部包按说明符过滤。`audit-architecture.cjs` 的 `importsOf` 同步覆盖裸 import 与 `require()`。

**层规则遮蔽检测（fail-closed）**：在未匹配层检查之后，对每条 `layers[i]` 收集当前命中的源文件；若命中非空且全部被**某一条**更早规则覆盖 → 输出 `FAIL-CLOSED — layer rule(s) shadowed...` 并 exit 2（零命中规则视为暂时无命中，跳过）。它防的是「把兜底规则挪到前面静默吞掉具体规则」；只能按当前仓库文件检查，不能预知未来新增文件。

「越契约」的合法落点只有三种：该模块自己的契约文件（`*-downstream.ts` / `*-upstream.ts`）、同层且已登记的 `*-lateral.ts`、`permits` 的 `contract-exempt` 豁免落点。装配模块作为调用方免于落点判定（向下自由接线到更低层内部文件），但它不再是别的模块的豁免落点。**目录深度不是证据，文件名前缀也不是证据**：`storage/manager/x`、`ui/toast/x` 一样报红，`renderer/shared/ipc/ipc-bus.ts` 这种名字以 `ipc-` 开头但其实是实现文件的，也照报。

**统一许可表（`layering-rules.json` 的 `permits`，2027-01-02 起）**：一张数组表按 `kind` 分发——`contract-exempt`（豁免落点的正则 `match`）、`dead-export`（契约表面闲置告警白名单，`ref` 格式 `<契约相对路径>#<导出名>`）、`lateral`（平级契约许可，`file` 为 `*-lateral.ts` 相对路径，`callers` 为允许的调用方模块名数组）。旧的 `exemptFromContract` 与 `contractSurfaceAllow` 字段已删除。`layers` / `domains` / `assemblyPoints` / `zeroRuntimeRoots` 属规则本体，不进 `permits`；upstream 事件键仍留在各域 upstream 契约文件里，不设中央词表。需要平级调用时，按 §4 格式在 `permits` 里登记 `lateral` 条目；未登记即报红。

「契约卫生」三条：契约文件（downstream / upstream / lateral 三种后缀）与 `shared/types` 出现 `export *` 直接判 `contract-fat`（红）；downstream 与 lateral 契约出现函数体 / 类 / 箭头函数 / `export default` 实现判 `contract-implementation`（红，upstream 豁免——它是 emitter 本体，唯一允许完整实现的契约）；契约的 runtime export 超过 `CONTRACT_RUNTIME_CAP = 12` 判 `contract-fat-warn`（黄，只告警不阻断，写进报告并打到 stderr）。超限不阻断是刻意的：该告警用于提示拆瘦契约表面，不改变 exit code。

**契约表面闲置告警（2027-01-02 起）**：逐契约统计其 runtime export 被其他模块引用的情况（具名 import / re-export 记名字，`import * as NS` 按 `NS.KEY` 记，`export *` 保守记全部）；无人引用者判 `contract-dead-warn`（黄，只告警，写进报告并打到 stderr，不改 exit code）。统计范围覆盖 downstream / upstream / lateral 三种契约。刻意长期保留的出口（目前仅 `main/signal/signal-downstream.ts#createStateSignal`）登记在 `permits` 的 `{ "kind": "dead-export", "ref": "<契约相对路径>#<导出名>" }` 条目里。只统计 runtime export，type-only 导出不在此列。拆掉闲置表面只删契约里的名字，不动内部实现。

判定前先 `stripComments()` 去掉注释：文档里写「禁止 `export *`」不该被当成违规。同理，`.js` 后缀的 import 说明符必须先归一化成 `.ts` 再查层，否则以 `.ts` 结尾的文件级层规则全部落空、悄悄退到兜底层。

**fail-closed（2027-01-02 起）**：检查器不再静默放过任何「量不到」的情况，全部打到 stderr 并 `exit 2`：
规则文件缺失 / 读不了 / JSON 解析失败；`layers` 为空或不是数组；任一 `layers[i].match` 不是字符串、不是合法 RegExp，或 `layer` 不是非负整数；`assemblyPoints` 不是数组或任一 entry 不是非空字符串 / 合法 RegExp；`permits` 不是数组、条目不是对象、`kind` 不在 `contract-exempt` / `dead-export` / `lateral` 枚举内、`contract-exempt.match` 非字符串或非法 RegExp、`dead-export.ref` 不符合 `<契约相对路径>#<导出名>`、`lateral.file` 不是 `*-lateral.ts`、`callers` 不是非空字符串数组、同一 `lateral.file` 重复登记；任一源文件或任一 import 目标匹配不到层规则（同时区分「无层规则匹配」与「目标文件不存在」，列出导入方）。规则正则在启动时一次性编译（`compiledLayers` / `assemblyRules`），`layerOf` / `layerNameOf` 不再各自 `new RegExp`，也再不会返回静默跳过的 `null`；`moduleOf` 对匹配 `assemblyPoints` 的路径统一返回逻辑模块 `'assembly'`。

**不要用 `*>` 把 `--edges` / `--baseline` 重定向到它们自己要写的文件**，会 EBUSY。让脚本自己写。`scripts/layering-report.txt`、`scripts/layering-edges.txt` 是运行产物，已进 `.gitignore`；`scripts/audit-architecture.cjs` 是独立监理工具，按 2027-01-02 决定**纳入版本库**与检查器一并维护（不再要求未跟踪）。

## 8. 已知盲区

- **模块粒度是 3 段路径**，`main/updater/*` 因此被切成 config/error/flow 等子模块；独立审计脚本按「组件」聚（`main/updater/*` 算一个），比本检查器宽。两套数字对不上时先对齐粒度。
- **JSON 等非 ts 资源不参与解析**：`main/services/logger/logger-path-store.ts` 引 `logger-manifest.json` 这类非 ts 资源（`.json` 等实际存在的文件）不参与解析、不算 dangling。
- **同目录文件级环仍是盲区**：`check-layering.cjs` 的 `cycle` 与 `audit-architecture.cjs` 的 `cycles` 都只在目录粒度判环、忽略同目录边（`a === b` 跳过），同目录文件之间的环两边都不报。目录级环现已双重检测，父↔子型由「模块内禁子引父」拦截。
- `domains` 目前只声明了 `renderer/welcome`：该目录内部子目录算组织，不算模块。`renderer/app` 故意不域化——popup、settings 是独立窗口，跨窗口引用应当暴露，不该被「同域」掩盖。
- **装配点按单模块判**：`assemblyPoints` 匹配的文件在 `moduleOf` 统一返回 `'assembly'`，不再被三段路径切成 `main/ipc/app` 等子模块；装配模块内部按模块内规则判，对外向下免契约落点，向上照常报红。
