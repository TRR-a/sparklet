// UI primitives contract [UI 原语对外契约]
// Single sanctioned entry for cross-module consumers of the ui domain.
// [ui 域对跨模块消费方的唯一合法入口]

export { initCustomTooltip } from 'sparklet/renderer/shared/ui/tooltip/custom-tooltip.js';
export { loadTheme, bindThemeBroadcastListener, setTheme } from 'sparklet/renderer/shared/ui/theme.js';
