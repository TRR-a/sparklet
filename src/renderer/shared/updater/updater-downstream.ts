// Renderer updater UI contract [渲染侧更新界面对外契约]
// Single sanctioned entry for cross-module consumers of the updater UI module.
// [updater 界面模块对跨模块消费方的唯一合法入口]

export { bindUpdaterDialogListener } from 'sparklet/renderer/shared/updater/dialog/updater-dialog-listener.js';
export { showUpdaterDialog } from 'sparklet/renderer/shared/updater/dialog/updater-dialog-show.js';