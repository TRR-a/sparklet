// File logger for the main process [主进程文件日志]
// Entry point, re-exports writer API [入口文件，re-export 写入 API]
// Writer & rotation in logger-writer.ts. Crash capture lives in crash-logging.ts and must NOT be
// re-exported here: that would make the logger module depend on main/services and create a cycle.
// [写入与轮转在 logger-writer.ts。崩溃捕获在 crash-logging.ts，禁止在此 re-export：
//  那会让 logger 模块反过来依赖 main/services，形成环]

export type { LogLevel } from 'sparklet/main/services/logger/logger-writer.js';
export {
  initLogger,
  errText,
  logger,
  writeScoped,
  getLogRoot,
} from 'sparklet/main/services/logger/logger-writer.js';
