// Project module contract [项目域对外契约]
// Single sanctioned entry for cross-module consumers of the project module.
// [project 模块对跨模块消费方的唯一合法入口]

export { previewFile } from 'sparklet/renderer/app/project/preview/scripts/project-preview-render.js';
export { saveCurrentFile } from 'sparklet/renderer/app/project/preview/scripts/project-preview-save.js';
export { closeFilePreview } from 'sparklet/renderer/app/project/preview/scripts/project-preview.js';
export { previewSignal } from 'sparklet/renderer/app/project/preview/scripts/project-preview-signal.js';
export type { PreviewSignals } from 'sparklet/renderer/app/project/preview/scripts/project-preview-signal.js';
