// Updater error: friendly message composition [更新器错误 - 友好提示组合]
//
// Composes the classifiers split out into error-classify.ts, error-context-label.ts,
// error-network-messages.ts and error-business-messages.ts.
// [组合 error-classify.ts、error-context-label.ts、error-network-messages.ts、
//  error-business-messages.ts 四个分类器]

import type { NetworkErrorType } from 'sparklet/shared/types/updater/updater.js';
import { classifyNetworkError } from 'sparklet/main/updater/error/error-classify.js';
import { contextLabel } from 'sparklet/main/updater/error/error-context-label.js';
import { businessErrorMessage } from 'sparklet/main/updater/error/error-business-messages.js';
import { networkErrorMessage } from 'sparklet/main/updater/error/error-network-messages.js';
import type { ErrorContext } from 'sparklet/main/updater/error/error-context-label.js';

/**
 * Convert a raw English updater error into a user-facing Chinese message
 * [把更新流程里的原始英文错误转换成用户能看懂的中文提示]
 * @param errorMsg Original error message [原始错误消息]
 * @param errorType Classification from classifyNetworkError (if omitted, inferred from errorMsg) [classifyNetworkError 返回的分类 (缺省会尝试从 errorMsg 推断)]
 * @param context Which stage the error occurred in, for a more precise prompt [发生在哪个阶段，提示更精准]
 */
export function formatFriendlyUpdateError(
  errorMsg: string | null,
  errorType: NetworkErrorType | null,
  context: ErrorContext = 'check',
): string {
  const type: NetworkErrorType = errorType && errorType !== 'unknown' ? errorType : classifyNetworkError(errorMsg);

  const ctxLabel = contextLabel(context);

  const networkMsg = networkErrorMessage(type, ctxLabel);
  if (networkMsg) return networkMsg;

  return businessErrorMessage(errorMsg, ctxLabel);
}
