// Updater dialog content: generic simple error [更新器弹窗内容 - 通用简单错误]

import { t } from 'sparklet/renderer/shared/i18n/i18n-downstream.js';
import { escapeHtml } from 'sparklet/renderer/shared/ui/ui-downstream.js';
import type { DialogContent } from 'sparklet/renderer/shared/updater/dialog/base/updater-dialog-types.js';

// ========== 10. Simple error (generic) [简单错误 (通用)] ==========
export function buildSimpleError(params: Record<string, unknown>): DialogContent {
  const title = t(String(params.titleKey || 'dialog.simpleError.title'));
  const bodyHtml = `
        <div class="upd-info-row">${t(String(params.bodyKey || 'dialog.simpleError.body'))}</div>
        ${params.detail ? `<div class="upd-info-row" style="margin-top:10px;font-size:12px;color:#666;word-break:break-all;">${escapeHtml(params.detail)}</div>` : ''}
      `;
  return {
    title,
    bodyHtml,
    buttons: [{ index: 0, label: t('dialog.simpleError.btnOk'), style: 'ok' }],
  };
}
