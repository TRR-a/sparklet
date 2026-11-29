// Windows module contract [窗口域对外契约]
// Single sanctioned entry for cross-module consumers of the windows module.
// [windows 模块对跨模块消费方的唯一合法入口]

export {
  getWelcomeWindow,
  setWelcomeWindow,
  getMainWindow,
  setMainWindow,
  getSettingsWindow,
  setSettingsWindow,
  getAboutWindow,
  setAboutWindow
} from 'sparklet/main/windows/window-registry.js';
export { syncGlowPosition } from 'sparklet/main/windows/window-glow-sync.js';
export type { WindowBounds, GlowSyncData } from 'sparklet/main/windows/window-glow-sync.js';
