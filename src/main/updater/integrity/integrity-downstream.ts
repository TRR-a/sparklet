// Update integrity contract [更新完整性校验对外契约]
// Single sanctioned entry for cross-module consumers of the integrity module.
// [integrity 模块对跨模块消费方的唯一合法入口]

export { verifyInstalledFiles } from 'sparklet/main/updater/integrity/integrity-files-verify.js';
export { selfCheckIntegrity } from 'sparklet/main/updater/integrity/integrity-self-check.js';