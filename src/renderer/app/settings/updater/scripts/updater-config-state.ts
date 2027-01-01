// Settings: updater config section state [设置 - 更新配置区状态]

import type { UpdaterConfig } from 'sparklet/shared/types/updater/updater.js';

/** Current updater config cache [当前更新配置缓存] */
let updaterConfig: UpdaterConfig | null = null;

/** Expose current updater config [暴露当前更新配置] */
export function getUpdaterConfig(): UpdaterConfig | null {
  return updaterConfig;
}

/** Persist current updater config cache [写入当前更新配置缓存] */
export function setUpdaterConfig(value: UpdaterConfig | null): void {
  updaterConfig = value;
}
