// Build-time helpers for `vite.config.ts` (Node only): "@evocaslab/ui/vite".
export function brandPlugin(options?: {
  /** The kit's generated folder, from the Vite root. Default `"brand/generated"`. */
  dir?: string;
}): import("vite").Plugin;
export { buildInfo, buildInfoDefines, buildInfoFile, buildInfoJson, readBuildInfo } from "./buildInfo.js";
export type { BuildInfo, BuildInfoOptions } from "./buildInfo.js";
