// Update check: manual progress / result reporting [更新检查 - 手动触发的进度与结果上报]
//
// Split out [已拆分]：progress forwarding → update-check-manual-progress.ts,
// failure feedback → update-check-manual-feedback.ts.

import { BrowserWindow } from 'electron';
import { updaterStateInternal } from 'sparklet/main/updater/base/base-downstream.js';
import { updaterSignal } from 'sparklet/main/updater/updater-upstream.js';
import { notifyManualFailure } from 'sparklet/main/updater/trigger/update-check-manual-feedback.js';

export { reportManualProgress } from 'sparklet/main/updater/trigger/update-check-manual-progress.js';

/**
 * Completion callback: reset state, publish status, toast on failure [完成回调：重置状态、发布状态、失败时 toast]
 */
export function reportManualResult(
  win: BrowserWindow | null
): (success: boolean, error?: string | null, friendlyError?: string | null) => void {
  return (success: boolean, error?: string | null, friendlyError?: string | null) => {
    updaterStateInternal.isChecking = false;
    updaterSignal.emit('updater:status-change', { checking: false });
    if (success) {
      updaterSignal.emit('updater:status-change', { done: true });
      console.log('[Updater] Manual update completed');
      return;
    }
    if (error) {
      notifyManualFailure(win, error, friendlyError ?? null);
    }
  };
}
