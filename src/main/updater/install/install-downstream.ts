// Update install contract [更新安装与校验对外契约]
// Single sanctioned entry for cross-module consumers of the install module.
// [install 模块对跨模块消费方的唯一合法入口]

export { verifyReleaseManifest } from 'sparklet/main/updater/install/verify-manifest-release.js';
export { verifyPackageIntegrity } from 'sparklet/main/updater/install/verify-package.js';
export { installUpdate } from 'sparklet/main/updater/install/installer.js';
export { runExternalUpdater } from 'sparklet/main/updater/install/installer-spawn.js';
