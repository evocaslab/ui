// `@evocaslab/ui/activity` is for apps without Vuetify or vue-router (a Tauri desktop app). Walk the static import
// graph of its entry from the source files and fail when any file imports either package.
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import * as activity from "../src/activity";
import * as main from "../src";
import * as report from "../src/report";

const ENTRY = resolve(process.cwd(), "src/activity/index.ts");
const FORBIDDEN = /^(?:vuetify|vue-router)(?:\/|$)/u;
const SPECIFIER = /(?:\bimport|\bexport)\s[^"';]*?from\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/gu;

function specifiers(file: string): string[] {
  const source = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//gu, "").replace(/^\s*\/\/.*$/gmu, "");
  return [...source.matchAll(SPECIFIER)].map((match) => match[1] ?? match[2] ?? match[3] ?? "");
}

function resolveLocal(from: string, specifier: string): string | undefined {
  const base = resolve(dirname(from), specifier);
  return [base, `${base}.ts`, `${base}/index.ts`].find((path) => /\.(?:ts|vue)$/u.test(path) && existsSync(path));
}

/** Every file reached from the entry and the forbidden imports met on the way, as "file -> package". */
function walk(entry: string): { files: string[]; offenders: string[] } {
  const seen = new Set<string>();
  const offenders: string[] = [];
  const queue = [entry];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const specifier of specifiers(file)) {
      if (FORBIDDEN.test(specifier)) offenders.push(`${relative(process.cwd(), file)} -> ${specifier}`);
      if (!specifier.startsWith(".")) continue;
      const next = resolveLocal(file, specifier);
      if (next !== undefined) queue.push(next);
    }
  }
  return { files: [...seen], offenders };
}

describe("@evocaslab/ui/activity", () => {
  it("reaches neither vuetify nor vue-router through any import", () => {
    const { files, offenders } = walk(ENTRY);
    expect(files.map((file) => relative(process.cwd(), file))).toEqual(expect.arrayContaining([
      "src/UiActivityLog.vue", "src/UiStatusBar.vue", "src/UiToastHost.vue", "src/UiCopyButton.vue",
      "src/UiTabs.vue", "src/UiAboutPanel.vue", "src/UiLoadSection.vue", "src/UiErrorSnack.vue",
      "src/UiActionButton.vue", "src/UiIconButton.vue",
      "src/UiTextField.vue", "src/UiPasswordField.vue", "src/UiSelectField.vue",
      "src/UiCheckboxField.vue", "src/UiNumberField.vue", "src/UiDateField.vue", "src/UiTimeField.vue",
    ]));
    expect(offenders).toEqual([]);
  });

  it("the walker catches a vuetify import (canary)", () => {
    const { offenders } = walk(resolve(process.cwd(), "tests/helpers.ts"));
    expect(offenders).toContain("tests/helpers.ts -> vuetify");
  });

  it("exports the same values as the main entry", () => {
    expect(activity.UiTabs).toBe(main.UiTabs);
    expect(activity.UiAboutPanel).toBe(main.UiAboutPanel);
    expect(activity.UiLoadSection).toBe(main.UiLoadSection);
    expect(activity.UiErrorSnack).toBe(main.UiErrorSnack);
    for (const [name, value] of Object.entries(activity)) expect(Reflect.get(main, name), name).toBe(value);
  });

  it("exports the shell text config, and its consumers need neither vuetify nor vue-router installed", () => {
    expect(activity.uiShellConfigKey).toBe(main.uiShellConfigKey);
    expect(activity.DEFAULT_SHELL_TEXT).toBe(main.DEFAULT_SHELL_TEXT);
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as { peerDependenciesMeta?: Record<string, { optional?: boolean }> };
    expect(pkg.peerDependenciesMeta?.vuetify?.optional).toBe(true);
    expect(pkg.peerDependenciesMeta?.["vue-router"]?.optional).toBe(true);
  });

  it("is listed in package.json exports", () => {
    const pkg: unknown = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8"));
    const exportsMap: unknown = typeof pkg === "object" && pkg !== null ? Reflect.get(pkg, "exports") : undefined;
    const entry: unknown = typeof exportsMap === "object" && exportsMap !== null ? Reflect.get(exportsMap, "./activity") : undefined;
    expect(entry).toEqual({ types: "./src/activity/index.ts", default: "./src/activity/index.ts" });
  });
});

describe("@evocaslab/ui/report", () => {
  it("reaches neither vuetify nor vue-router, is exported and matches the main entry", () => {
    expect(walk(resolve(process.cwd(), "src/report/index.ts")).offenders).toEqual([]);
    for (const [name, value] of Object.entries(report)) expect(Reflect.get(main, name), name).toBe(value);
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as { exports: Record<string, unknown> };
    expect(pkg.exports["./report"]).toEqual({ types: "./src/report/index.ts", default: "./src/report/index.ts" });
  });
});
