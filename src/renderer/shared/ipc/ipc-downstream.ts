// IPC outlet contract for the renderer [渲染侧 IPC 出口契约]
// Single sanctioned entry for cross-module consumers of the ipc domain.
// [ipc 域对跨模块消费方的唯一合法入口]

export { bus } from 'sparklet/renderer/shared/ipc/ipc-bus.js';
