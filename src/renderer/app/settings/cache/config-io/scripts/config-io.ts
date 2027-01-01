// Settings: config import/export section - handles config file backup and restore [设置：配置导入导出区域 - 处理配置文件备份和还原]
//
// Split out [已拆分]：export → config-io-export.ts,
// import → config-io-import.ts, events → config-io-events.ts.

export { handleExportUpdaterConfig } from 'sparklet/renderer/app/settings/cache/config-io/scripts/config-io-export.js';
export { handleImportUpdaterConfig } from 'sparklet/renderer/app/settings/cache/config-io/scripts/config-io-import.js';
export { bindImportExportEvents } from 'sparklet/renderer/app/settings/cache/config-io/scripts/config-io-events.js';
