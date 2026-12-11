// Renderer storage contract [渲染侧存储对外契约]
// Single sanctioned entry for cross-module consumers of the storage module.
// [storage 模块对跨模块消费方的唯一合法入口]

export { default as storageManager } from 'sparklet/renderer/shared/storage/manager/storage-manager.js';