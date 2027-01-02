# Sparklet Architecture Constitution

> This is the English translation. If it differs from the [Chinese version](./architecture-constitution.zh-CN.md), the Chinese version is authoritative.

This document is the final authority on layering and dependencies. If it conflicts with a work order, this document prevails; if it conflicts with the code, the code prevails, and this file must be updated to match.

## 1. Direction

Only upper layers may depend on lower layers. Layer numbers are defined in `scripts/layering-rules.json`; changing the layer table changes the constitution, and this file must be updated accordingly.

Semantic aliases for layer numbers (used in discussion and error messages; enforcement still uses the numeric `layer`):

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

- `shared/types` is L0 (types): anyone may import it, but it must have zero runtime.
- `renderer/welcome` is L6 (window); the rest of `renderer/app` is L7 (assembly).
- On the main side, L7 (assembly) contains only the assembly layer: `main/ipc`, `main/lifecycle`, `main/bootstrap`, `main/index.ts`; preload is L8 (bridge) and may import types only.

Three prohibitions, independent of layer numbers:

1. **Non-downward**: cross-module imports must be strictly downward. `toLayer >= fromLayer` is always a violation — upward (`toLayer > fromLayer`) has **no exemption, ever**; a same-layer edge (`toLayer === fromLayer`) has exactly one legal form: it must land on `[module-name]-lateral.ts` in the provider's directory, and that file must have the caller module registered in a `lateral` entry's `callers` in the `permits` table of `layering-rules.json`. An unregistered lateral file, a wrong caller registration, or using a lateral file in a non-same-layer direction is always a violation. Otherwise, same-layer semantics are "the depended-on side should sink." A `contract-exempt` exemption only exempts the landing target, not the direction.
2. **No bypassing contracts**: cross-module imports may only target the other module's contract file — downward lands on `[module-name]-downstream.ts` / `[module-name]-upstream.ts`, or same-layer, registered `[module-name]-lateral.ts`. The assembly module (see §6) is the only caller exempt from the contract-landing requirement. The exemption list (`contract-exempt` in `permits`) only governs landing targets.
3. **No child-to-parent imports within a module**: inside a single module directory tree, dependencies are likewise downward only — a parent directory may import from child directories/leaves, while a child directory may not import back into its parent/ancestor directories. Sibling files in the same directory may import each other, but must not form a cycle (file-level cycles remain violations). Judgment depends only on directory ancestry, not on layer numbers.

## 2. Upstream contracts (upstream)

- Only a producer that **actually emits** creates `[module-name]-upstream.ts`; the parent module recognizes only keys in the allowlist. Events produced and consumed entirely within the module do not count as a producer and do not get an upstream contract.
- Invalid keys are blocked by a safety gate: throw in dev, log an Error and drop in prod. **Never throw in a way that crashes production**; `strict` is enabled only at the development assembly point.
- When the event table contains state-like signals (panel open/closed, window state, etc.), it must also provide `get()`, using `createStateSignal`.
- The two emitters are physically isolated: `src/main/signal/emitter.ts` and `src/renderer/shared/signal/emitter.ts`; their bodies are byte-for-byte identical, differing only in the header comment, and this is checked by `check:layers`. One upstream per domain; no central vocabulary.
- Emitters may only be obtained from `main/signal/signal-downstream.ts`, never by importing `main/signal/emitter.ts` directly: upstream contract files are ordinary modules and must obey contracts too.

**Why upstream contracts sit at L2, not L1**: their `hooks.report` imports `main/services/logger/logger-downstream.ts` (logger is at L1). If upstream were also at L1, it and logger would be a same-layer cross-module direct connection — even though it imports a contract file, that still counts as same-layer private coupling. At L2 it is strictly downward relative to logger; at the same time it must sit below every emitting submodule (`updater/trigger` is at L5), so L2 is the only layer that satisfies both constraints. New domains follow the same rule: **upstream layer = max(lowest layer it depends on) + 1, and it must be lower than every emitter in that domain**.

## 3. Downstream contracts (downstream)

- Location: in the depended-on module's own directory, named `[module-name]-downstream.ts`.
- Export only a curated interface; `export *` is forbidden, as is re-exporting an internal implementation file as a whole.
- Name exports using **provider vocabulary**, not caller vocabulary: when two callers need the same capability, do not open one entry per caller.
- Imports of implementation files inside the same module from a contract file are a legal single hop and are not subject to "bypassing contracts."
- Shape: downstream allows only four forms — pure re-exports, `export type` / `interface` declarations, read-only getter facades, and namespace aggregate objects (regrouping internal symbols, zero business logic). Implementations such as `export function` / `export class` / arrow functions / `export default` are forbidden; implementations must stay in internal files. Upstream is the only contract allowed a full implementation (it is the emitter itself).

## 4. Lateral contracts (lateral)

- Location: in the provider's (callee's) module directory, named `[module-name]-lateral.ts`.
- May only be used for same-layer cross-module calls, and the direction must be strictly same-layer; upward is never exempt (even if a user/config adds the caller to `callers`, `toLayer > fromLayer` is still flagged red). A lateral file is not a legal landing target for a downward edge either.
- A lateral contract may only `re-export` implementations (or declare types) from its own module; **re-exporting from another module's contract is forbidden**, preventing lateral contract chains.
- Hygiene rules match downstream: no `export *`, no implementations (`function` / `class` / arrow functions / `export default`), runtime export cap of 12, and `contract-dead-warn` applies (a `dead-export` entry may be registered).
- Must be registered in the unified `permits` table in `layering-rules.json`, in the form: `{ "kind": "lateral", "file": "<contract-relative-path>.ts", "callers": ["<caller-module>", "..."] }`. `callers` are module names (the result of `moduleOf`), not file paths; an unregistered file, a caller not in `callers`, or duplicate registration of the same file is rejected or flagged red by the checker. Deleting the entry takes effect immediately.

## 5. Exemptions

| Target | Reason |
| --- | --- |
| `shared/types/**` | Shared foundation for everyone; exempt from contract requirements, but must have zero runtime |
| `renderer/shared/app-info.ts` | Generated by `scripts/sync-version.cjs`; do not edit by hand |
| `renderer/shared/global.d.ts` | Ambient declarations |

These exemption entries are registered uniformly in the `permits` table of `layering-rules.json` with `kind` `contract-exempt` (the old field `exemptFromContract` has been removed). The exemption list governs **landing targets** (direct imports, bypassing contract requirements, allowing child-directory imports back into parent directories within a module), **not direction**: cross-module same-layer/upward edges are not allowed just because the target is on the exemption list; same-layer edges may only use a registered lateral contract from §4.

Zero runtime for `shared/types` is a hard check, not a style suggestion. The reason has been verified: pure type files compile via tsc to `export {};` (ESM syntax), which is harmless in renderer, but **`require` on the main side would throw SyntaxError immediately**.

## 6. Assembly points

`main/index.ts`, `main/bootstrap/**`, `main/lifecycle/**`, and `main/ipc/**` are grouped in `moduleOf` into one logical module, `assembly` — internal wiring within the assembly module no longer counts as cross-module same-layer: parent importing child, and siblings in the same directory importing each other, are allowed; a child directory importing back into a parent directory is still flagged red as `intra-module-upward` (same rule as ordinary modules).

Externally, the assembly module **may only depend strictly downward** across modules, and upward edges remain constrained; it is the only caller exempt from the "contract landing" requirement: downward wiring into internal files of lower modules is not restricted by contract landing, but it is no longer a legal landing target for other modules.

## 7. Checker

```
npm run check:layers           # ratchet comparison; exit 1 on new violations
npm run check:layers:baseline  # accept current violations and rewrite baseline
npm run check:layers:edges     # export dependency edges for manual graph review
npm run selftest:signal        # nine emitter assertions
```

Check order: cross-process → non-downward (upward is never exempt; same-layer is allowed only when the target is `*-lateral.ts` and the caller module is in `permits.lateral.callers`) → intra-module upward (applies to assembly too) → bypassing contracts (`fromModule === 'assembly'` skips landing check) → zero runtime → contract hygiene → idle contract surfaces → emitter drift between the two copies → directory-level cycles (SCC). Violations with the same `(kind, from, to)` are deduplicated; for `cycle` violations, `file` is the sorted directory string.

**Directory-level cycles (since 2027-01-02)**: `check-layering.cjs` builds a directory graph from all cross-directory import edges (ignoring same-directory edges) and runs iterative Tarjan SCC; an SCC of size > 1 is a `cycle` (red; a new one exits 1 under the default ratchet mode), with `file` being the sorted directory string. File-level cycles within the same directory are still not checked (see §8, known blind spots). `audit-architecture.cjs` keeps its own independent directory-level SCC check (`cycles`), with matching granularity and no shared code.

**Import extraction**: `readImports` resolves `sparklet/*` aliases, relative paths (`./`, `../`, normalized `.js → .ts`), bare side-effect imports (`import '...'`), and `require('...')`; external packages are filtered out by specifier. `importsOf` in `audit-architecture.cjs` likewise covers bare imports and `require()`.

**Shadowed layer-rule detection (fail-closed)**: after the unmatched-layer check, for each `layers[i]`, collect the source files that currently match it; if the matches are non-empty and all of them are covered by **a single** earlier rule → print `FAIL-CLOSED — layer rule(s) shadowed...` and exit 2 (a rule with zero matches is treated as temporarily unmatched and skipped). This guards against "moving a catch-all rule ahead of specific rules, silently swallowing them"; it can only check against current repository files and cannot predict future files.

There are only three legal landing targets for "bypassing contracts": the module's own contract file (`*-downstream.ts` / `*-upstream.ts`), a same-layer registered `*-lateral.ts`, or a `contract-exempt` landing target in `permits`. As a caller, the assembly module skips the landing check (downward wiring to lower-layer internal files is free), but it is no longer an exemption landing target for other modules. **Directory depth is not evidence, and a filename prefix is not evidence**: `storage/manager/x` and `ui/toast/x` are flagged red all the same; `renderer/shared/ipc/ipc-bus.ts`, whose name starts with `ipc-` but is actually an implementation file, is flagged too.

**Unified permits table (`permits` in `layering-rules.json`, since 2027-01-02)**: one array table dispatched by `kind` — `contract-exempt` (regex `match` for exempt landing targets), `dead-export` (allowlist for idle-contract-surface warnings, `ref` format `<contract-relative-path>#<export-name>`), `lateral` (same-layer contract permission: `file` is the relative path to a `*-lateral.ts`, `callers` is the array of allowed caller module names). The old `exemptFromContract` and `contractSurfaceAllow` fields have been removed. `layers` / `domains` / `assemblyPoints` / `zeroRuntimeRoots` are rule definitions and do not go into `permits`; upstream event keys stay in each domain's upstream contract file, with no central vocabulary. To make a same-layer call, register a `lateral` entry in `permits` per the format in §4; without registration it is flagged red.

Three "contract hygiene" rules: contract files (all three suffixes: downstream / upstream / lateral) and `shared/types` using `export *` are directly flagged `contract-fat` (red); downstream and lateral contracts containing function bodies / classes / arrow functions / `export default` implementations are flagged `contract-implementation` (red; upstream is exempt because it is the emitter itself and the only contract allowed a full implementation); a contract with more than `CONTRACT_RUNTIME_CAP = 12` runtime exports is flagged `contract-fat-warn` (yellow, warning only, non-blocking, written to the report and to stderr). The non-blocking threshold is deliberate: the warning exists to prompt trimming the contract surface and does not change the exit code.

**Idle contract-surface warning (since 2027-01-02)**: for each contract, count runtime exports referenced by other modules (named imports / re-exports record names; `import * as NS` records `NS.KEY`; `export *` conservatively counts everything); if nobody references an export, it is flagged `contract-dead-warn` (yellow, warning only, written to the report and stderr, does not change the exit code). Coverage includes all three contract suffixes: downstream / upstream / lateral. Exports deliberately kept long-term (currently only `main/signal/signal-downstream.ts#createStateSignal`) are registered in a `permits` entry `{ "kind": "dead-export", "ref": "<contract-relative-path>#<export-name>" }`. Only runtime exports are counted; type-only exports are excluded. Trimming an idle surface only deletes names from the contract, never touches the implementation.

Before judgment, run `stripComments()` to remove comments: writing "no `export *`" in documentation should not be treated as a violation. Likewise, `.js`-suffixed import specifiers must be normalized to `.ts` before layer lookup; otherwise all file-level layer rules ending in `.ts` would miss and silently fall through to the catch-all layer.

**fail-closed (since 2027-01-02)**: the checker no longer silently lets any "unmeasurable" case through; all of them go to stderr and `exit 2`:
missing / unreadable / JSON-parse-failed rules file; `layers` empty or not an array; any `layers[i].match` not a string or not a valid RegExp, or `layer` not a non-negative integer; `assemblyPoints` not an array or any entry not a non-empty string / valid RegExp; `permits` not an array, an entry not an object, `kind` not in the `contract-exempt` / `dead-export` / `lateral` enum, `contract-exempt.match` not a string or invalid RegExp, `dead-export.ref` not matching `<contract-relative-path>#<export-name>`, `lateral.file` not `*-lateral.ts`, `callers` not a non-empty array of strings, or duplicate registration of the same `lateral.file`; any source file or any import target fails to match a layer rule (distinguishing "no layer rule matched" from "target file does not exist", listing the importer). Rule regexes are compiled once at startup (`compiledLayers` / `assemblyRules`); `layerOf` / `layerNameOf` no longer each run `new RegExp`, and never return a silently skipped `null`; `moduleOf` always returns the logical module `'assembly'` for paths matching `assemblyPoints`.

**Do not use `*>` to redirect `--edges` / `--baseline` to the files they themselves write** — that causes EBUSY. Let the script write them. `scripts/layering-report.txt` and `scripts/layering-edges.txt` are run artifacts and are already in `.gitignore`; `scripts/audit-architecture.cjs` is an independent supervision tool that, per the 2027-01-02 decision, is **tracked in version control** and maintained alongside the checker (no longer required to stay untracked).

## 8. Known blind spots

- **Module granularity is 3 path segments**: `main/updater/*` is therefore split into submodules such as config/error/flow; the independent audit script groups by "component" (`main/updater/*` counts as one), which is broader than this checker. When the two sets of numbers disagree, align granularity first.
- **Non-ts resources such as JSON are not parsed**: `main/services/logger/logger-path-store.ts` imports `logger-manifest.json`; such non-ts resources (`.json` and other existing files) are not parsed and do not count as dangling.
- **Same-directory file-level cycles remain a blind spot**: both `cycle` in `check-layering.cjs` and `cycles` in `audit-architecture.cjs` detect cycles only at directory granularity and ignore same-directory edges (`a === b` skipped), so cycles among files in the same directory are reported by neither. Directory-level cycles are now double-checked, and child→parent imports are blocked by "no child-to-parent imports within a module."
- `domains` currently declares only `renderer/welcome`: subdirectories inside that directory are organization, not modules. `renderer/app` is deliberately not domainized — popup and settings are separate windows, so cross-window references should stay visible and not be masked as "same domain."
- **Assembly points are judged as one module**: files matching `assemblyPoints` all return `'assembly'` from `moduleOf` and are no longer split into `main/ipc/app` and other submodules by 3-segment paths; inside the assembly module, intra-module rules apply; outward downward edges are exempt from contract landing; upward edges are flagged red as usual.
