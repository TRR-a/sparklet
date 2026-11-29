// Project preview state channel [项目预览 - 状态通道]
// The panel owns its own visibility as state instead of being commanded by callers.
// [面板把自身可见性作为状态持有，而不是被调用方直接命令]

import type { SignalHooks, StateSignal } from 'sparklet/shared/types/signal.js';
import { createStateSignal } from 'sparklet/renderer/shared/signal/signal-downstream.js';
import { logApi } from 'sparklet/renderer/shared/api/api-downstream.js';

/** Channels emitted by the preview panel [预览面板发出的通道] */
export type PreviewSignals = {
  'preview:visible': boolean;
};

const hooks: SignalHooks = {
  report: (message) => logApi.error('signal', message),
};

export const previewSignal: StateSignal<PreviewSignals> = createStateSignal<PreviewSignals>(
  ['preview:visible'],
  hooks,
  'app/project/preview',
);
