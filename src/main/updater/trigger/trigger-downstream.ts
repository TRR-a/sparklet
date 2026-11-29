// Update trigger contract [更新触发对外契约]
// Single sanctioned entry for cross-module consumers of the trigger module.
// [trigger 模块对跨模块消费方的唯一合法入口]

export { checkPendingUpdate } from 'sparklet/main/updater/trigger/update-check-pending.js';
export { autoCheckUpdate } from 'sparklet/main/updater/trigger/update-check-auto.js';
export { checkUpdateManually } from 'sparklet/main/updater/trigger/update-check-manual.js';
