// Updater config contract [更新配置对外契约]
// Single sanctioned entry for cross-module consumers of the config module.
// [config 模块对跨模块消费方的唯一合法入口]

export {
  broadcastConfigChange,
  getCheckInterval,
  getConfigItem,
  getUpdateBehavior,
  readConfig,
  setConfigItem,
  startConfigWatcher,
  writeConfig
} from 'sparklet/main/updater/config/config-manager.js';