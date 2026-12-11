// Highlight language router - extension resolution and dispatch [高亮语言路由 - 扩展名解析与分发]
// Split out of highlight.ts so markdown fences can delegate back to the router
// without importing the module entry (which imports markdown back, closing a
// parent-child cycle). [从 highlight.ts 拆出，让 markdown 围栏能委托回路由，而不回引模块入口、形成父子环]

import { escapeHtml } from 'sparklet/renderer/shared/highlight/base/highlight-utils.js';
import { highlightJson } from 'sparklet/renderer/shared/highlight/base/highlight-json.js';
import { highlightHtml } from 'sparklet/renderer/shared/highlight/base/highlight-html.js';
import { highlightMarkdown } from 'sparklet/renderer/shared/highlight/markdown/highlight-markdown.js';
import { highlightCStyle, C_STYLE_DIALECTS } from 'sparklet/renderer/shared/highlight/cstyle/highlight-cstyle.js';

/** Language resolver per file extension [按扩展名解析语言] */
const EXT_LANG: Record<string, string> = {
  ts: 'ts', tsx: 'ts', mts: 'ts', cts: 'ts',
  js: 'js', jsx: 'js', mjs: 'js', cjs: 'js',
  css: 'css', scss: 'css', less: 'css',
  html: 'html', htm: 'html', svg: 'html', xml: 'html',
  json: 'json', jsonc: 'json',
  md: 'md', markdown: 'md',
  py: 'py', pyw: 'py',
};

/**
 * Map a file name to a supported language id ('' if unsupported)
 * [将文件名映射到受支持的语言 ID (不支持返回 '')]
 */
export function getLanguageForFile(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return EXT_LANG[ext] ?? '';
}

/**
 * Highlight code in the given language [按语言高亮代码]
 * Unknown languages return escaped plain text [未知语言返回转义纯文本]
 */
export function highlightCode(code: string, lang: string): string {
  switch (lang) {
    case 'json': return highlightJson(code);
    case 'md': return highlightMarkdown(code);
    case 'html': return highlightHtml(code);
    case 'ts': return highlightCStyle(code, C_STYLE_DIALECTS.js);
    case 'js': return highlightCStyle(code, C_STYLE_DIALECTS.js);
    case 'css': return highlightCStyle(code, C_STYLE_DIALECTS.css);
    case 'py': return highlightCStyle(code, C_STYLE_DIALECTS.py);
    default: return escapeHtml(code);
  }
}
