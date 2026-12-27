import type { Plugin } from "vite";

/** The stamp as written to `build.json` (snake_case on disk) and as the page sees it. */
export interface BuildInfo {
  /** The page's own SemVer (`package.json`, or the release tag with `versionFromTags`); the server has its own. */
  version: string;
  commit: string;
  builtAt: string;
  dirty: boolean;
}

export interface BuildInfoOptions {
  /** Plugin name, e.g. `"hq-build-info"`. Default `"build-info"`. */
  name?: string;
  /** Environment variables checked in order for the commit (a Docker build has no git); first non-empty wins. */
  envCommit?: readonly string[];
  /** Environment variables for the dirty flag (`1`, `true`, `yes`, `on`); read only when a commit came from the env. */
  envDirty?: readonly string[];
  /** The `package.json` that gives the version. Default `<root>/package.json`. */
  packageJson?: string;
  /**
   * Take the version from the last `vX.Y.Z` tag (`0.1.2`, `0.1.2+170` with commits since); a higher `package.json`
   * version wins, and it is used where there is no tag or git. Switch the server's version at the same time, or the
   * page and the server differ. Default `false`.
   */
  versionFromTags?: boolean;
  /** Environment variables checked in order for the version (a Docker build has no tags); first non-empty wins. */
  envVersion?: readonly string[];
  /** Where `git` runs and `package.json` is found. Default `process.cwd()`. */
  root?: string;
  /** The environment to read. Default `process.env`. */
  env?: Readonly<Record<string, string | undefined>>;
}

/** What this bundle is built from: the env commit (and dirty flag) when set, else `git`, else commit "unknown". */
export function readBuildInfo(options?: BuildInfoOptions): BuildInfo;

/** The `build.json` body: `{ version, commit, built_at, dirty }`. */
export function buildInfoJson(info: BuildInfo): string;

/** Emits `build.json` next to `index.html`. */
export function buildInfoFile(info: BuildInfo, name?: string): Plugin;

/** The usual `define` entries (`__BUILD_VERSION__`, `__BUILD_COMMIT__`, `__BUILD_TIME__`, `__BUILD_DIRTY__`). */
export function buildInfoDefines(info: BuildInfo): Record<string, string>;

/**
 * One call for a `vite.config.ts`: `const { info, plugin, define } = buildInfo({ name: "hq-build-info", envCommit: [...] })`,
 * then `plugins: [plugin]` and `define`.
 */
export function buildInfo(options?: BuildInfoOptions): { info: BuildInfo; plugin: Plugin; define: Record<string, string> };
