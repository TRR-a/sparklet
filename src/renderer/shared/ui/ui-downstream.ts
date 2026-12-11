// UI primitives contract [UI 原语对外契约]
// Single sanctioned entry for cross-module consumers of the ui domain.
// [ui 域对跨模块消费方的唯一合法入口]

export { initCustomTooltip } from 'sparklet/renderer/shared/ui/tooltip/custom-tooltip.js';
export { loadTheme, bindThemeBroadcastListener, setTheme } from 'sparklet/renderer/shared/ui/theme.js';
export { bindToastListener } from 'sparklet/renderer/shared/ui/toast/toast-listener.js';
export { showToast } from 'sparklet/renderer/shared/ui/toast/toast-view.js';
export { showCustomConfirm } from 'sparklet/renderer/shared/ui/dialog/custom-dialog.js';
export { escapeHtml } from 'sparklet/renderer/shared/ui/dom/dom-escape-html.js';
export { formatDate, formatDateTime } from 'sparklet/renderer/shared/ui/dom/dom-format-date.js';
export { formatDays } from 'sparklet/renderer/shared/ui/dom/dom-format-days.js';
export type { ToastType, ToastEventData } from 'sparklet/renderer/shared/ui/toast/toast-types.js';
export type { ConfirmOptions } from 'sparklet/renderer/shared/ui/dialog/custom-dialog-types.js';