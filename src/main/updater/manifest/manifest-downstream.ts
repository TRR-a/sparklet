// Release manifest contract [发布清单对外契约]
// Single sanctioned entry for cross-module consumers of the manifest module.
// [manifest 模块对跨模块消费方的唯一合法入口]

export { extractAssetsFromRelease } from 'sparklet/main/updater/manifest/manifest-helper.js';
export { fetchReleasesManifest, readCurrentManifest } from 'sparklet/main/updater/manifest/manifest-fetch.js';
export type { ReleaseData } from 'sparklet/main/updater/manifest/manifest-types.js';