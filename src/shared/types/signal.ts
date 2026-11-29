// Signal channel contracts shared by the main and renderer processes [主进程与渲染进程共享的信号通道契约]
// Types only: this folder is compiled by the main tsconfig into CommonJS and never yields a
// runtime module usable by the renderer, so a value or implementation here would break it.
// [纯类型：本目录只被主进程 tsconfig 编译为 CommonJS，不会产出渲染进程可用的运行时模块，
//  一旦在此导出值或实现，渲染进程引用即失效]

/** Emitter bound to one payload table [绑定一张载荷表的事件发射器] */
export interface SignalEmitter<M> {
  /** Subscribe to one channel; returns the unsubscribe function [订阅单个通道，返回退订函数] */
  on<K extends keyof M & string>(key: K, handler: (payload: M[K]) => void): () => void;
  /** Emit one channel; unauthorized keys are dropped by the gate [发射单个通道，未授权键被安检门丢弃] */
  emit<K extends keyof M & string>(key: K, payload: M[K]): void;
}

/** Emitter that replays its last payload to late subscribers [向迟到订阅者回放最后一次载荷的发射器] */
export interface StateSignal<M> extends SignalEmitter<M> {
  /** Last payload of one channel; undefined before the first emit [某通道的最后载荷，未发射过为 undefined] */
  get<K extends keyof M & string>(key: K): M[K] | undefined;
}

/** Runtime hooks injected by the assembly point [由装配点注入的运行时钩子] */
export interface SignalHooks {
  /** Violation reporter, injected so the emitter stays dependency-free [违规上报口，注入以保证发射器零依赖] */
  report?: (message: string) => void;
  /** true throws on violation (dev), false reports and drops (prod) [true=违规抛错(dev)，false=上报并丢弃(prod)] */
  strict?: boolean;
}
