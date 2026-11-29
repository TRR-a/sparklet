// Signal module contract [信号模块对外契约]
// Single sanctioned entry for cross-module consumers of the signal module.
// [signal 模块对跨模块消费方的唯一合法入口]

export { createEmitter, createStateSignal } from 'sparklet/renderer/shared/signal/emitter.js';
