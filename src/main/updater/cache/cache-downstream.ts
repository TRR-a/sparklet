// Update cache contract [更新缓存对外契约]
// Single sanctioned entry for cross-module consumers of the cache module.
// [cache 模块对跨模块消费方的唯一合法入口]

export {
  getCachedZipPath,
  markSuccessFirstLaunch,
  registerCachedZip,
  verifyCachedZip
} from 'sparklet/main/updater/cache/cache-registry.js';
export {
  cleanupExpired,
  clearAllCache,
  clearCacheByVersion,
  getLatestCacheInfo
} from 'sparklet/main/updater/cache/cache-cleanup.js';