// Updater module contract [更新模块对外契约]
// Single sanctioned entry for cross-module consumers of the updater domain.
// [updater 域对跨模块消费方的唯一合法入口]
//
// Only the state facade lives here — orchestration entry points belong to the
// assembly level and are imported directly by the assembly points.
// [这里只放状态门面；编排入口属于装配层，由装配点直引真实文件]

import { updaterStateInternal } from 'sparklet/main/updater/base/base-downstream.js';

export const updaterState = {
  get isUpdating() { return updaterStateInternal.isUpdating; },
  get pendingUpdate() { return updaterStateInternal.pendingUpdate; },
  get updateDisabled() { return updaterStateInternal.updateDisabled; },
  get isChecking() { return updaterStateInternal.isChecking; }
};
