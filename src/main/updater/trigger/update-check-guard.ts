// Update check: manual-trigger guard [更新检查 - 手动触发前置守卫]

import { broadcastToast } from 'sparklet/main/updater/dialog/dialog-downstream.js';
import { updaterStateInternal } from 'sparklet/main/updater/base/base-downstream.js';

/**
 * Check preconditions for a manual update check, toasting the reason when blocked
 * [检查手动更新的前置条件，被阻止时用 toast 说明原因]
 * @returns true when the check may proceed [可继续时返回 true]
 */
export function canCheckManually(): boolean {
  if (updaterStateInternal.updateDisabled) {
    console.log('[Updater] Update disabled, cannot check manually');
    broadcastToast({ key: 'updater.toast.disabledByCli' }, 'warning', 3000);
    return false;
  }

  if (updaterStateInternal.isChecking || updaterStateInternal.isUpdating) {
    broadcastToast({ key: 'updater.toast.checking' }, 'info', 3000);
    return false;
  }
  return true;
}
