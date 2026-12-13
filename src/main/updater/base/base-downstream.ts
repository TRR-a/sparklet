// Updater base contract [更新域底座对外契约]
// Single sanctioned entry for cross-module consumers of the base module.
// [base 模块对跨模块消费方的唯一合法入口]
//
// The base module owns the updater's zero-domain-dependency layer: constants,
// mutable shared state, path resolution, hash/version helpers and pending-update
// types. Everything here may be imported by any updater sub-domain.
// [base 模块承载更新域零领域依赖的底座：常量、可变共享状态、路径解析、
//  哈希/版本工具、待装更新类型。此处的符号可被更新域任意子域引用]
//
// Cross-module consumers get grouped namespaces, not 35 flat symbols — the
// contract is a small, stable API surface. [跨模块消费方拿的是分组命名空间，
//  不是 35 个平铺符号：契约要小、稳、纯净]

// ---------- GitHub source [GitHub 来源] ----------
import { GITHUB_OWNER, GITHUB_REPO, GITHUB_API_URL } from 'sparklet/main/updater/base/constants-github.js';

// ---------- Directory names [目录名] ----------
import { TEMP_DIR_NAMES, CONFIG_DIR_NAMES, UPDATE_CACHE_DIRNAME } from 'sparklet/main/updater/base/constants-dirs.js';

// ---------- Default config & intervals [默认配置与检查间隔] ----------
import { DEFAULT_CONFIG, INTERVAL_OPTIONS } from 'sparklet/main/updater/base/constants-default-config.js';

// ---------- Network & package naming [网络与包命名] ----------
import {
  MAX_RETRY_COUNT,
  RETRY_DELAY_MS,
  DOWNLOAD_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  PACKAGE_NAME_PATTERN,
  DISABLE_UPDATE_FLAGS
} from 'sparklet/main/updater/base/constants-network.js';

// ---------- Cache retention [缓存保留策略] ----------
import {
  DEFAULT_CACHE_SUCCESS_RETENTION_DAYS,
  CACHE_RETENTION_MIN_DAYS,
  CACHE_RETENTION_MAX_DAYS,
  CACHE_UNUSED_RETENTION_DAYS,
  CACHE_MAX_VERSIONS,
  CACHE_SUCCESS_MARK_DELAY_MS
} from 'sparklet/main/updater/base/constants-cache-retention.js';

// ---------- Integrity rules [完整性校验规则] ----------
import {
  INTEGRITY_FILENAME_BLACKLIST,
  INTEGRITY_EXTENSION_BLACKLIST,
  isExcludedFromIntegrity,
  INTEGRITY_BLACKLIST_FILENAMES
} from 'sparklet/main/updater/base/integrity-rules.js';

// ---------- Mutable shared state [可变共享状态] ----------
import { updaterStateInternal } from 'sparklet/main/updater/base/update-state.js';

// ---------- Path resolution [路径解析] ----------
import {
  getAppRoot,
  getInstallRoot,
  getUserDataPath,
  getTempPath,
  getUpdaterScriptPath,
  getUpdateCacheDir,
  getUpdateCacheMetaPath
} from 'sparklet/main/updater/base/updater-paths.js';

// ---------- Hash & version helpers [哈希与版本工具] ----------
import { normalizeVersion, computeSha256, getHashField } from 'sparklet/main/updater/base/hash-utils.js';

// ---------- Pending update types [待装更新类型] ----------
import type { PendingUpdateInfo, RollbackContext } from 'sparklet/main/updater/base/updater-pending-types.js';

export const GITHUB = { OWNER: GITHUB_OWNER, REPO: GITHUB_REPO, API_URL: GITHUB_API_URL } as const;

export const DIRS = { TEMP_DIR_NAMES, CONFIG_DIR_NAMES, UPDATE_CACHE_DIRNAME } as const;

export const CONFIG = { DEFAULT_CONFIG, INTERVAL_OPTIONS } as const;

export const NETWORK = {
  MAX_RETRY_COUNT,
  RETRY_DELAY_MS,
  DOWNLOAD_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  PACKAGE_NAME_PATTERN,
  DISABLE_UPDATE_FLAGS
} as const;

export const CACHE = {
  DEFAULT_CACHE_SUCCESS_RETENTION_DAYS,
  RETENTION_MIN_DAYS: CACHE_RETENTION_MIN_DAYS,
  RETENTION_MAX_DAYS: CACHE_RETENTION_MAX_DAYS,
  UNUSED_RETENTION_DAYS: CACHE_UNUSED_RETENTION_DAYS,
  MAX_VERSIONS: CACHE_MAX_VERSIONS,
  SUCCESS_MARK_DELAY_MS: CACHE_SUCCESS_MARK_DELAY_MS
} as const;

export const INTEGRITY = {
  FILENAME_BLACKLIST: INTEGRITY_FILENAME_BLACKLIST,
  EXTENSION_BLACKLIST: INTEGRITY_EXTENSION_BLACKLIST,
  BLACKLIST_FILENAMES: INTEGRITY_BLACKLIST_FILENAMES,
  isExcludedFromIntegrity
} as const;

export const PATHS = {
  getAppRoot,
  getInstallRoot,
  getUserDataPath,
  getTempPath,
  getUpdaterScriptPath,
  getUpdateCacheDir,
  getUpdateCacheMetaPath
} as const;

export const HASH = { normalizeVersion, computeSha256, getHashField } as const;

export { updaterStateInternal };
export type { PendingUpdateInfo, RollbackContext };
