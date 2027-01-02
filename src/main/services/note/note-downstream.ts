// Notes service contract [笔记服务对外契约]
// Single sanctioned entry for cross-module consumers of the note module.
// [note 模块对跨模块消费方的唯一合法入口]

export { ensureNotesDir } from 'sparklet/main/services/note/base/note-paths.js';
export { deleteNote } from 'sparklet/main/services/note/io/note-delete.js';
export { getNote } from 'sparklet/main/services/note/io/note-read.js';
export { listNotes } from 'sparklet/main/services/note/io/note-list.js';
export { permanentDeleteNote } from 'sparklet/main/services/note/io/note-permanent-delete.js';
export { restoreNote } from 'sparklet/main/services/note/io/note-restore.js';
export { saveNote } from 'sparklet/main/services/note/io/note-save.js';
export { searchNotes } from 'sparklet/main/services/note/io/note-search.js';
export type { OldNote } from 'sparklet/main/services/note/io/notes-service.js';