// Updater upstream events [更新域向上事件]
// The only sanctioned channel for events the updater pushes toward the UI.
// Consumers accept the whitelisted keys only; anything else is reported and
// dropped by the emitter gate, never thrown in production.
// [更新域向 UI 推送事件的唯一合法通道：消费方只认白名单键，其余由安检门上报并丢弃]
//
// Layer note: this file sits at L2, below every updater sub-module that emits,
// so no emitter has to reach upward to publish. [本文件置于 L2，低于所有发射子模块]

import { app } from 'electron';
import type { SignalEmitter, SignalHooks } from 'sparklet/shared/types/signal.js';
import { createEmitter } from 'sparklet/main/signal/signal-downstream.js';
import { logger } from 'sparklet/main/services/logger/logger-downstream.js';

/** Channels the updater may publish [更新域允许发布的事件通道] */
export type UpdaterSignals = {
  'updater:progress': { msg: string; percent: number };
  'updater:status-change': { checking?: boolean; done?: boolean; error?: string };
};

const hooks: SignalHooks = {
  report: (message) => logger.error('signal', message),
  strict: !app.isPackaged,
};

export const updaterSignal: SignalEmitter<UpdaterSignals> = createEmitter<UpdaterSignals>(
  ['updater:progress', 'updater:status-change'],
  hooks,
  'main/updater',
);