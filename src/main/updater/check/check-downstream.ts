// Update check contract [更新检查对外契约]
// Single sanctioned entry for cross-module consumers of the check module.
// [check 模块对跨模块消费方的唯一合法入口]

export { getCurrentVersion, checkForUpdates } from 'sparklet/main/updater/check/check.js';
