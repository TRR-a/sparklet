// Logger writer contract [日志写入对外契约]
// Single sanctioned entry for cross-module consumers of the logger module.
// [logger 模块对跨模块消费方的唯一合法入口]

export { errText } from 'sparklet/main/services/logger/logger-format.js';
export { markConsoleBroken, write } from 'sparklet/main/services/logger/logger-write.js';
export { logger } from 'sparklet/main/services/logger/logger-instance.js';