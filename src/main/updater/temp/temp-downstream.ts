// Update temp directory contract [更新临时目录对外契约]
// Single sanctioned entry for cross-module consumers of the temp module.
// [temp 模块对跨模块消费方的唯一合法入口]

export { acquireTempDir } from 'sparklet/main/updater/temp/temp-acquire.js';
export { releaseTempDir } from 'sparklet/main/updater/temp/temp-release.js';