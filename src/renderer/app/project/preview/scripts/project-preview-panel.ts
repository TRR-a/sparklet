// Project preview: panel show/hide [项目预览 - 面板显示/隐藏]
// The panel subscribes to its own visibility channel at load time, so callers
// only publish state and never touch the DOM directly.
// [面板在加载时订阅自身可见性通道，调用方只发布状态，不再直接操作 DOM]

import { previewSignal } from 'sparklet/renderer/app/project/preview/scripts/project-preview-signal.js';

/** Apply visibility to the DOM [把可见性落到 DOM] */
function applyPreviewVisibility(show: boolean): void {
  const previewEl = document.getElementById('filePreview');
  const colorPalette = document.querySelector('.color-palette') as HTMLElement | null;
  const noteTitle = document.getElementById('noteTitle');
  const editorToolbar = document.querySelector('.editor-toolbar') as HTMLElement | null;
  const noteArea = document.getElementById('noteArea');
  const notePreview = document.getElementById('notePreview');

  if (previewEl) previewEl.style.display = show ? 'flex' : 'none';
  if (colorPalette) colorPalette.style.display = show ? 'none' : '';
  if (noteTitle) noteTitle.style.display = show ? 'none' : '';
  if (editorToolbar) editorToolbar.style.display = show ? 'none' : '';
  if (noteArea) noteArea.style.display = show ? 'none' : '';
  if (notePreview) notePreview.style.display = show ? 'none' : '';
}

previewSignal.on('preview:visible', applyPreviewVisibility);
