// Updater initialization [更新器初始化]
//
// Split out [已拆分]：startup background tasks → updater-startup-tasks.ts,
// quit hook → updater-quit-hook.ts.

import { ensureDialogResponseHandler } from 'sparklet/main/updater/dialog/dialog-downstream.js';
import { updaterStateInternal } from 'sparklet/main/updater/base/base-downstream.js';
import { startConfigWatcher } from 'sparklet/main/updater/config/config-downstream.js';
import { startUpdateTimer } from 'sparklet/main/updater/startup/update-timer.js';
import { checkDisableFlags } from 'sparklet/main/updater/startup/updater-disable-flags.js';
import { scheduleStartupCacheCleanup } from 'sparklet/main/updater/startup/updater-startup-cache-cleanup.js';
import { scheduleStartupFileIntegrityCheck } from 'sparklet/main/updater/startup/updater-startup-file-check.js';
import { runStartupSelfCheck } from 'sparklet/main/updater/startup/updater-startup-self-check.js';
import { bindQuitHook } from 'sparklet/main/updater/startup/updater-quit-hook.js';

/**
 * Initialize updater module [初始化更新模块]
 */
export function initUpdater(): void {
  checkDisableFlags();

  // Register renderer custom dialog response handler (register once only) [注册渲染层自定义弹窗响应 handler (仅注册一次)]
  ensureDialogResponseHandler();

  startConfigWatcher();

  scheduleStartupCacheCleanup();
  scheduleStartupFileIntegrityCheck();
  runStartupSelfCheck();

  if (updaterStateInternal.pendingUpdate) {
    console.log('[Updater] Pending update found, will install on app exit');
  }

  bindQuitHook();

  startUpdateTimer();

  console.log('[Updater] Update module initialized');
}
