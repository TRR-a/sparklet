// Update flow: unexpected failure handling [更新流程 - 异常失败处理]

import { formatFriendlyUpdateError } from 'sparklet/main/updater/error/error-downstream.js';
import type { CompleteCallback } from 'sparklet/main/updater/dialog/dialog-downstream.js';
import { cleanupUpdateArtifacts } from 'sparklet/main/updater/flow/stages/ops/update-flow-cleanup.js';
import type { FlowArtifacts } from 'sparklet/main/updater/flow/stages/update-flow-stages-install.js';

/** Clean up artifacts, report the raw + friendly error, and clear the updating flag [清理产物、回报原始与友好错误并复位更新标记] */
export async function handleFlowError(
  err: unknown,
  artifacts: FlowArtifacts,
  onComplete: CompleteCallback | null,
  clearUpdating: () => void
): Promise<void> {
  const rawErr = err instanceof Error ? err.message : String(err);
  console.error('[Updater] Update process error:', err);
  await cleanupUpdateArtifacts(artifacts.zipPath, artifacts.tempDir, artifacts.isManualDir);
  clearUpdating();
  const friendly = formatFriendlyUpdateError(rawErr, null, 'check');
  onComplete && onComplete(false, rawErr, friendly);
}
