// Vite build stamp: a `build.json` next to `index.html` that an open page polls (`useUpdateCheck`) to notice a newer
// deploy. Node-only: import from "@evocaslab/ui/vite", never from the package root. Plain JavaScript (Node refuses to
// load TypeScript from node_modules); the types are in `buildInfo.d.ts`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function git(root, ...args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf-8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null; // no git (Docker image) or not a repository
  }
}

function firstSet(env, names) {
  for (const name of names) {
    const value = (env[name] ?? "").trim();
    if (value !== "") return value;
  }
  return "";
}

/** The `version` of `package.json`, else "0.0.0". */
function packageVersion(path) {
  const parsed = JSON.parse(readFileSync(path, "utf-8"));
  const version = typeof parsed === "object" && parsed !== null && "version" in parsed ? parsed.version : undefined;
  return typeof version === "string" ? version : "0.0.0";
}

/**
 * The version the last `vX.Y.Z` tag gives: `0.1.2`, or `0.1.2+170` with 170 commits since. A `manifest` version above
 * the tag wins (a release prepared but not tagged yet); so does it with no git, no tag or a shallow clone.
 */
function taggedVersion(root, manifest) {
  const described = git(root, "describe", "--tags", "--long", "--match", "v[0-9]*.[0-9]*.[0-9]*");
  const match = /^v(\d+)\.(\d+)\.(\d+)-(\d+)-g[0-9a-f]+$/.exec(described ?? "");
  if (match === null) return manifest;
  const [, major, minor, patch, since] = match;
  const tag = [major, minor, patch].map(Number);
  const own = (manifest.split(/[-+]/)[0] ?? "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  const ahead = tag.map((part, index) => (own[index] ?? 0) - part).find((difference) => difference !== 0) ?? 0;
  if (ahead > 0) return manifest;
  return since === "0" ? tag.join(".") : `${tag.join(".")}+${since}`;
}

export function readBuildInfo(options = {}) {
  const root = options.root ?? process.cwd();
  const env = options.env ?? process.env;
  const envCommit = firstSet(env, options.envCommit ?? []);
  const envDirty = firstSet(env, options.envDirty ?? []).toLowerCase();
  const dirty = envCommit !== ""
    ? ["1", "true", "yes", "on"].includes(envDirty)
    : Boolean(git(root, "status", "--porcelain", "--untracked-files=no"));
  const manifest = () => packageVersion(options.packageJson ?? resolve(root, "package.json"));
  const version = firstSet(env, options.envVersion ?? []) || (options.versionFromTags ? taggedVersion(root, manifest()) : manifest());
  return {
    version,
    commit: envCommit || git(root, "rev-parse", "HEAD") || "unknown",
    builtAt: new Date().toISOString(),
    dirty,
  };
}

export function buildInfoJson(info) {
  return `${JSON.stringify({ version: info.version, commit: info.commit, built_at: info.builtAt, dirty: info.dirty }, null, 2)}\n`;
}

export function buildInfoFile(info, name = "build-info") {
  return {
    name,
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "build.json", source: buildInfoJson(info) });
    },
  };
}

export function buildInfoDefines(info) {
  return {
    __BUILD_VERSION__: JSON.stringify(info.version),
    __BUILD_COMMIT__: JSON.stringify(info.commit),
    __BUILD_TIME__: JSON.stringify(info.builtAt),
    __BUILD_DIRTY__: JSON.stringify(info.dirty),
  };
}

export function buildInfo(options = {}) {
  const info = readBuildInfo(options);
  return { info, plugin: buildInfoFile(info, options.name), define: buildInfoDefines(info) };
}
