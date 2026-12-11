// Update check: manual trigger [更新检查 - 手动触发]
// Guard in update-check-guard.ts, reporting in update-check-manual-report.ts
// [守卫在 update-check-guard.ts，上报在 update-check-manual-report.ts]

import { BrowserWindow } from 'electron';
import { updaterStateInternal } from 'sparklet/main/updater/base/base-downstream.js';
import { performUpdate } from 'sparklet/main/updater/flow/flow-downstream.js';
import { canCheckManually } from 'sparklet/main/updater/trigger/update-check-guard.js';
import { reportManualProgress, reportManualResult } from 'sparklet/main/updater/trigger/update-check-manual-report.js';
import { updaterSignal } from 'sparklet/main/updater/updater-upstream.js';

/**
 * Manually trigger update check (user clicks "check now") [手动触发更新检查 (用户点击「立即检查」)]
 */
export function checkUpdateManually(): void {
  if (!canCheckManually()) return;

  updaterStateInternal.isChecking = true;
  console.log('[Updater] Manual check triggered');

  updaterSignal.emit('updater:status-change', { checking: true });

  const win = BrowserWindow.getFocusedWindow();
  performUpdate(reportManualProgress(), reportManualResult(win));
}
