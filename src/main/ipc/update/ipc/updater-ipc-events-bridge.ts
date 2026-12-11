// Updater event bridge [更新事件桥]
// Assembly layer: subscribes to the updater upstream contract and forwards each
// whitelisted event to the focused window. The updater itself no longer knows
// which window exists. [装配层订阅更新域向上契约并转发到聚焦窗口，更新域不再知道窗口存在]

import { BrowserWindow } from 'electron';
import { updaterSignal } from 'sparklet/main/updater/updater-upstream.js';

/** Deliver to the focused window when one exists [存在聚焦窗口时投递] */
function deliver(channel: string, payload: unknown): void {
  const win = BrowserWindow.getFocusedWindow();
  if (!win || win.isDestroyed()) return;
  win.webContents.send(channel, payload);
}

/** Wire the updater channels to the window layer once [把更新通道接到窗口层，仅接一次] */
export function bridgeUpdaterEvents(): void {
  updaterSignal.on('updater:progress', (payload) => deliver('updater:progress', payload));
  updaterSignal.on('updater:status-change', (payload) => deliver('updater:status-change', payload));
}