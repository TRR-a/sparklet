// Signal emitter for the main process [主进程信号发射器]
// Body below must stay byte-identical to sparklet/renderer/shared/signal/emitter.ts
// apart from this header comment block; check-layering enforces the comparison.
// [除本行外，正文必须与渲染进程同名文件逐字节一致，由 check-layering 校验]

import type { SignalEmitter, SignalHooks, StateSignal } from 'sparklet/shared/types/signal.js';

type AnyHandler = (payload: unknown) => void;

/** Report a violation through the injected sink, or throw in strict mode [经注入的上报口报告违规，严格模式抛错] */
function report(hooks: SignalHooks, message: string): void {
  if (hooks.strict) throw new Error(message);
  const sink = hooks.report ?? console.error;
  try {
    sink(message);
  } catch {
    /* reporting must never break the emitter [上报失败不得中断发射] */
  }
}

/** Shared core: channel bags plus the permission gate [共用内核：通道订阅集合与安检门] */
function build(allowed: readonly string[], hooks: SignalHooks, label: string, keepLast: boolean) {
  const permit = new Set<string>(allowed);
  const bags = new Map<string, Set<AnyHandler>>();
  const last = new Map<string, unknown>();

  /** Gate: unauthorized channel names are reported and dropped, never thrown through [安检门：未授权通道被上报并丢弃，绝不向外抛] */
  const gate = (key: string): boolean => {
    if (permit.has(key)) return true;
    report(hooks, `[安检拦截] ${label} 试图发送非法事件 ${key}`);
    return false;
  };

  const on = (key: string, handler: AnyHandler): (() => void) => {
    if (!gate(key)) return () => {};
    let bag = bags.get(key);
    if (!bag) {
      bag = new Set<AnyHandler>();
      bags.set(key, bag);
    }
    bag.add(handler);
    if (keepLast && last.has(key)) {
      try {
        handler(last.get(key));
      } catch (err) {
        report(hooks, `[信号回放异常] ${label} ${key}: ${String(err)}`);
      }
    }
    return () => {
      bag.delete(handler);
    };
  };

  const emit = (key: string, payload: unknown): void => {
    if (!gate(key)) return;
    if (keepLast) last.set(key, payload);
    const bag = bags.get(key);
    if (!bag) return;
    for (const handler of Array.from(bag)) {
      try {
        handler(payload);
      } catch (err) {
        report(hooks, `[信号处理异常] ${label} ${key}: ${String(err)}`);
      }
    }
  };

  return { on, emit, last };
}

/** Create a stateless channel group [创建无状态通道组] */
export function createEmitter<M>(
  allowed: readonly (keyof M & string)[],
  hooks: SignalHooks = {},
  label = 'signal',
): SignalEmitter<M> {
  const core = build(allowed as readonly string[], hooks, label, false);
  return { on: core.on, emit: core.emit } as SignalEmitter<M>;
}

/** Create a channel group that replays its last payload to late subscribers [创建向迟到订阅者回放最后载荷的通道组] */
export function createStateSignal<M>(
  allowed: readonly (keyof M & string)[],
  hooks: SignalHooks = {},
  label = 'signal',
): StateSignal<M> {
  const core = build(allowed as readonly string[], hooks, label, true);
  return {
    on: core.on,
    emit: core.emit,
    get: (key: string) => core.last.get(key),
  } as StateSignal<M>;
}
