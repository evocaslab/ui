// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { buildInfo, buildInfoJson, readBuildInfo } from "../src/vite";

// A git hook (pre-commit, pre-push) runs this with GIT_DIR and friends set: `git init` and `git status` in the temp dir
// would then act on the real repository. Drop them for the test.
const savedGitEnv = Object.entries(process.env).filter(([name]) => name.startsWith("GIT_"));
let dir = "";
beforeEach(() => {
  for (const [name] of savedGitEnv) Reflect.deleteProperty(process.env, name);
  dir = mkdtempSync(join(tmpdir(), "ui-build-info-"));
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "app", version: "1.2.3" }));
});
afterEach(() => {
  for (const [name, value] of savedGitEnv) process.env[name] = value;
  rmSync(dir, { recursive: true, force: true });
});

describe("the published entry", () => {
  it("loads with plain node (no TypeScript stripping from node_modules)", () => {
    const entry = pathToFileURL(resolve(process.cwd(), "src/vite/index.js")).href;
    const script = `const m = await import(${JSON.stringify(entry)}); process.stdout.write(typeof m.buildInfo);`;
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf-8" });
    expect(out).toBe("function");
  });
});

describe("readBuildInfo", () => {
  it("takes commit and dirty from the first set env variable", () => {
    const info = readBuildInfo({
      root: dir,
      envCommit: ["NEW_COMMIT", "OLD_COMMIT"],
      envDirty: ["NEW_DIRTY", "OLD_DIRTY"],
      env: { NEW_COMMIT: " ", OLD_COMMIT: " abc123 ", OLD_DIRTY: "YES" },
    });
    expect(info).toMatchObject({ version: "1.2.3", commit: "abc123", dirty: true });
    expect(Number.isNaN(Date.parse(info.builtAt))).toBe(false);
  });

  it("is not dirty when the env commit has no dirty flag", () => {
    expect(readBuildInfo({ root: dir, envCommit: ["C"], envDirty: ["D"], env: { C: "abc" } }).dirty).toBe(false);
  });

  it("falls back to unknown outside a git repository", () => {
    const info = readBuildInfo({ root: dir, env: {} });
    expect(info.commit).toBe("unknown");
    expect(info.dirty).toBe(false);
  });

  it("reads git for the commit and the dirty flag", () => {
    const git = (...args: string[]): string => execFileSync("git", args, { cwd: dir, encoding: "utf-8" });
    git("init", "-q");
    git("add", "package.json");
    git("-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "init");
    const clean = readBuildInfo({ root: dir, env: {} });
    expect(clean.commit).toBe(git("rev-parse", "HEAD").trim());
    expect(clean.dirty).toBe(false);
    writeFileSync(join(dir, "package.json"), JSON.stringify({ version: "9.9.9" }));
    expect(readBuildInfo({ root: dir, env: {} })).toMatchObject({ dirty: true, version: "9.9.9" });
  });

  it("defaults the version to 0.0.0 and honours packageJson", () => {
    writeFileSync(join(dir, "other.json"), "{}");
    expect(readBuildInfo({ root: dir, packageJson: join(dir, "other.json"), env: {} }).version).toBe("0.0.0");
  });

  it("with versionFromTags shows the release tag, not the stale package version", () => {
    const git = (...args: string[]): string =>
      execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "tag.gpgSign=false", ...args], {
        cwd: dir,
        encoding: "utf-8",
      });
    const version = (): string => readBuildInfo({ root: dir, env: {}, versionFromTags: true }).version;
    git("init", "-q");
    git("add", "package.json");
    git("commit", "-q", "-m", "init");
    expect(version()).toBe("1.2.3"); // no tag yet
    git("tag", "v1.4.0");
    expect(version()).toBe("1.4.0");
    git("commit", "-q", "--allow-empty", "-m", "more");
    git("tag", "part-v9.0.0"); // another part's tag does not count
    expect(version()).toBe("1.4.0+1");
    expect(readBuildInfo({ root: dir, env: {} }).version).toBe("1.2.3"); // opt-in
    writeFileSync(join(dir, "package.json"), JSON.stringify({ version: "1.5.0" }));
    expect(version()).toBe("1.5.0"); // prepared release, not tagged yet
  });

  it("takes the version from the first set env variable", () => {
    expect(readBuildInfo({ root: dir, env: { V: " 2.0.0+4 " }, envVersion: ["NONE", "V"] }).version).toBe("2.0.0+4");
  });
});

describe("build.json", () => {
  it("is snake_case with a trailing newline, the shape the page polls", () => {
    const text = buildInfoJson({ version: "1.0.0", commit: "abc", builtAt: "2026-01-01T00:00:00.000Z", dirty: false });
    expect(text.endsWith("\n")).toBe(true);
    expect(JSON.parse(text)).toEqual({ version: "1.0.0", commit: "abc", built_at: "2026-01-01T00:00:00.000Z", dirty: false });
  });

  it("the plugin emits it as build.json and exposes define entries", () => {
    const { plugin, define, info } = buildInfo({ name: "x-build-info", root: dir, env: { C: "abc" }, envCommit: ["C"] });
    expect(plugin.name).toBe("x-build-info");
    const emitted: { fileName: string; source: string }[] = [];
    const hook = plugin.generateBundle;
    const run = typeof hook === "function" ? hook : hook?.handler;
    run?.call({ emitFile: (file: { fileName: string; source: string }) => emitted.push(file) } as never, {} as never, {} as never, false);
    expect(emitted).toHaveLength(1);
    expect(emitted[0]?.fileName).toBe("build.json");
    expect(JSON.parse(emitted[0]?.source ?? "{}")).toMatchObject({ version: "1.2.3", commit: "abc" });
    expect(define.__BUILD_COMMIT__).toBe('"abc"');
    expect(define.__BUILD_VERSION__).toBe(JSON.stringify(info.version));
  });
});
