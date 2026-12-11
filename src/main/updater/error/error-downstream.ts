// Updater error contract [更新错误处理对外契约]
// Single sanctioned entry for cross-module consumers of the error module.
// [error 模块对跨模块消费方的唯一合法入口]

export { classifyNetworkError } from 'sparklet/main/updater/error/error-classify.js';
export { formatFriendlyUpdateError } from 'sparklet/main/updater/error/error-friendly.js';