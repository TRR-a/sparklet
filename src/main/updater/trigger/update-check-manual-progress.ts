// Update check: manual progress forwarding [更新检查 - 手动进度转发]

import { updaterSignal } from 'sparklet/main/updater/updater-upstream.js';

/** Progress callback that publishes to the updater upstream channel [把进度发布到更新域向上通道的回调] */
export function reportManualProgress(): (msg: string, percent: number) => void {
  return (msg, percent) => {
    console.log(`[Updater] Manual progress: ${msg} (${percent}%)`);
    updaterSignal.emit('updater:progress', { msg, percent });
  };
}
