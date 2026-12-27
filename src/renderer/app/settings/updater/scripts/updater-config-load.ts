// Settings: load updater config into UI [设置 - 加载更新配置到 UI]

import { appApi, updaterApi } from 'sparklet/renderer/shared/api/api-downstream.js';
import { setIsDevEnvironment, getUpdaterConfig, setUpdaterConfig } from 'sparklet/renderer/app/settings/updater/scripts/updater-config-state.js';
import { applyProdConfigUI } from 'sparklet/renderer/app/settings/updater/scripts/updater-config-load-prod.js';

/**
 * Load updater config from main process and apply to UI [从主进程加载更新配置并应用到 UI]
 */
export async function loadUpdaterConfig(): Promise<void> {
  try {
    setIsDevEnvironment(await appApi.isDev());

    setUpdaterConfig(await updaterApi.getConfig());
    const updaterConfig = getUpdaterConfig();
    if (!updaterConfig) return;

    applyProdConfigUI(updaterConfig);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('加载更新配置失败:', msg);
  }
}
