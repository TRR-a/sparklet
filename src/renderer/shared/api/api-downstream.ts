// Renderer capability gateway contract [渲染侧能力网关对外契约]
// Single sanctioned entry for cross-module consumers of the api domain.
// [api 域对跨模块消费方的唯一合法入口]
//
// Deliberately curated — no `export *`, provider vocabulary only.
// [精选接口，禁止 export *，只用提供方词汇]

export { storeApi } from 'sparklet/renderer/shared/api/store-api.js';
export { windowApi } from 'sparklet/renderer/shared/api/window/window-api.js';
export { appApi } from 'sparklet/renderer/shared/api/app-api.js';
export { broadcastApi } from 'sparklet/renderer/shared/api/broadcast-api.js';
export { updaterApi } from 'sparklet/renderer/shared/api/updater/updater-api.js';
export { systemApi } from 'sparklet/renderer/shared/api/system-api.js';
export { logApi } from 'sparklet/renderer/shared/api/log-api.js';
export { installGlobalErrorHooks } from 'sparklet/renderer/shared/api/global-error-hooks.js';
