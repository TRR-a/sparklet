// Custom syntax highlighter entry [自定义语法高亮入口]
// Thin re-export of the router kept at the module root so external consumers
// (via highlight-downstream) keep a stable path. [路由的薄转发，留在模块根，保证外部消费路径稳定]

export { getLanguageForFile, highlightCode } from 'sparklet/renderer/shared/highlight/base/highlight-router.js';
