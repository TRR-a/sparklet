// Updater dialog contract [更新弹窗对外契约]
// Single sanctioned entry for cross-module consumers of the dialog module.
// [dialog 模块对跨模块消费方的唯一合法入口]
//
// Imports the real implementations directly rather than going through dialog.ts,
// which is kept only as an entry shell.
// [直引真实实现而不经过 dialog.ts 入口壳]

export { promptRendererDialog, ensureDialogResponseHandler } from 'sparklet/main/updater/dialog/dialog-core.js';
export type { ProgressCallback, CompleteCallback } from 'sparklet/main/updater/dialog/dialog-core.js';
export { showUpdateDialog, showNotifyOnlyDialog, showRestartDialog } from 'sparklet/main/updater/dialog/dialog-prompts.js';
export { broadcastToast } from 'sparklet/main/updater/dialog/dialog-toast.js';
