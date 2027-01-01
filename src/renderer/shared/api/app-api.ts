// Core application API (renderer side) [核心应用 API (渲染侧)]
// Version and official-site link [版本与官网链接]

import { bus } from 'sparklet/renderer/shared/ipc/ipc-downstream.js';

export const appApi = {
  /** Application version string [应用版本号] */
  getVersion(): Promise<string> {
    return bus.invoke<string>('app:get-version');
  },

  /** Open the official website [打开官网] */
  openOfficialSite(): Promise<{ success: boolean; error?: string }> {
    return bus.invoke('app:open-official-site');
  },
};
