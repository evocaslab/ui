// Tree-shaking check: bundles a tiny consumer (tests/fixtures/treeShaking/main.ts) with Vite the way an app does and
// reads the output. The consumer imports two components from the package by name, so the import goes through
// package.json (`exports`, `sideEffects`) exactly as in an app's node_modules. The unused components must be dropped,
// and the CSS the used ones import for its side effect (`import "./shell/shell.css"`) must stay: with
// `"sideEffects": false` the bundler drops it, so package.json lists `**/*.css` (B-261127-ui-tree-shaking-check).
// @vitest-environment node
import vue from "@vitejs/plugin-vue";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, type Rollup } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repo = process.cwd();
const fixture = resolve(repo, "tests/fixtures/treeShaking/main.ts");
// The fixture imports the barrel by path so it type-checks inside this repo; the consumer copy imports it by name.
const barrelPath = "../../../src/index";
const packageName = "@evocaslab/ui";

const isOutput = (value: unknown): value is Rollup.RollupOutput =>
  typeof value === "object" && value !== null && "output" in value;

let app = "";
let js = "";
let css = "";

beforeAll(async () => {
  app = mkdtempSync(join(tmpdir(), "ui-tree-shaking-"));
  mkdirSync(join(app, "node_modules", "@evocaslab"), { recursive: true });
  symlinkSync(repo, join(app, "node_modules", "@evocaslab", "ui"), "dir");
  const source = readFileSync(fixture, "utf8");
  expect(source).toContain(`"${barrelPath}"`);
  writeFileSync(join(app, "main.ts"), source.replace(`"${barrelPath}"`, `"${packageName}"`));

  const result = await build({
    configFile: false,
    logLevel: "silent",
    root: app,
    plugins: [vue()],
    build: {
      write: false,
      minify: false,
      lib: { entry: join(app, "main.ts"), formats: ["es"], fileName: "main" },
      rollupOptions: { external: ["vue", "vue-router", "vuetify"] },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  for (const out of outputs) {
    if (!isOutput(out)) throw new Error("expected a finished build, not a watcher");
    for (const file of out.output) {
      if (file.type === "chunk") js += file.code;
      else if (file.fileName.endsWith(".css")) css += String(file.source);
    }
  }
}, 60_000);

afterAll(() => {
  if (app) rmSync(app, { recursive: true, force: true });
});

describe("tree shaking of the public barrel", () => {
  it("bundles the used components", () => {
    expect(js).toContain("ui-external-link");
    expect(js).toContain("ui-tabs__list");
  });

  it("drops the components the consumer does not import", () => {
    expect(js).not.toContain("ui-datatable");
    expect(js).not.toContain("ui-audit");
  });

  it("keeps the CSS a used component imports for its side effect", () => {
    expect(css).toContain(".ui-external-link");
  });

  it("keeps the CSS of a used component's own stylesheet", () => {
    expect(css).toContain(".ui-tabs__list");
  });

  // webpack matches `sideEffects` against the path without the query, so `UiTabs.vue?vue&type=style` counts as the
  // side-effect-free `UiTabs.vue` and its <style> block may be dropped: components import a .css file instead.
  it("no component has a <style> block", () => {
    const withStyle = readdirSync(resolve(repo, "src"), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".vue"))
      .filter((file) => readFileSync(resolve(repo, "src", file), "utf8").includes("<style"));
    expect(withStyle).toEqual([]);
  });

  it("drops the CSS of unused components", () => {
    expect(css).not.toContain(".ui-datatable");
  });
});
