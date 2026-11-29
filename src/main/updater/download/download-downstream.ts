// Update download contract [更新下载对外契约]
// Single sanctioned entry for cross-module consumers of the download module.
// [download 模块对跨模块消费方的唯一合法入口]

export { downloadFile } from 'sparklet/main/updater/download/download-file.js';
export type { ProgressCallback } from 'sparklet/main/updater/download/download-file.js';
export { downloadWithRetry } from 'sparklet/main/updater/download/download-retry.js';
