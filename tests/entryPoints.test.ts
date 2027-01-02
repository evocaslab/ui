// Each `exports` entry of the package imported alone: it pulls nothing outside its column of the charter table
// (hq docs/design/shared-ui-charter.md, section 4), and stays under its size budget (tests/entryBudgets.json).
// The graph is read from the sources (static import, dynamic import, CSS @import), so no build is needed.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const EXTENSIONS = ["", ".ts", ".js", ".vue", ".css", ".json", "/index.ts", "/index.js"];
const SPECIFIER = /(?:\bfrom\s+|\bimport\s*\(?\s*|@import\s+(?:url\()?\s*)["']([^"']+)["']/g;

interface Graph {
  files: string[];
  packages: string[];
  bytes: number;
}

function resolveLocal(from: string, specifier: string): string | undefined {
  const base = resolve(dirname(from), specifier);
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return undefined;
}

function graphOf(entry: string): Graph {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [resolve(ROOT, entry)];
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined || files.has(file)) continue;
    files.add(file);
    if (file.endsWith(".json")) continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(SPECIFIER)) {
      const specifier = match[1];
      if (specifier === undefined || specifier.startsWith("data:") || specifier.startsWith("http")) continue;
      if (specifier.startsWith(".")) {
        const local = resolveLocal(file, specifier);
        if (local !== undefined) queue.push(local);
      } else {
        packages.add(specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0] ?? specifier);
      }
    }
  }
  const list = [...files].map((file) => relative(ROOT, file)).sort();
  const bytes = [...files].reduce((sum, file) => sum + statSync(file).size, 0);
  return { files: list, packages: [...packages].sort(), bytes };
}

interface Entry {
  name: string;
  file: string;
  /** Bare packages the entry may import (none by default). */
  packages: string[];
  /** Local path prefixes the entry must not reach. */
  forbidden: string[];
}

const ENTRIES: Entry[] = [
  { name: "tokens.css", file: "src/tokens.css", packages: [], forbidden: ["src/"] },
  { name: "tokens.json", file: "src/tokens.json", packages: [], forbidden: ["src/"] },
  // The Brandforge bridge is one file over the app's own tokens.
  { name: "brand.css", file: "src/brand.css", packages: [], forbidden: ["src/Ui", "src/static/", "src/index.ts", "src/chart/"] },
  { name: "vuetify.css", file: "src/vuetify.css", packages: [], forbidden: ["src/Ui", "src/static/", "src/index.ts", "src/chart/"] },
  { name: "look.css", file: "src/look.css", packages: [], forbidden: ["src/Ui", "src/static/", "src/index.ts", "src/chart/"] },
  { name: "layers.css", file: "src/layers.css", packages: [], forbidden: ["src/"] },
  // base.css depends on tokens and on nothing else.
  { name: "base.css", file: "src/base.css", packages: [], forbidden: ["src/static/", "src/Ui", "src/index.ts", "src/chart/", "src/focus.css"] },
  { name: "chart/core", file: "src/chart/core.ts", packages: [], forbidden: ["src/static/", "src/Ui"] },
  { name: "static/ui.js", file: "src/static/ui.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/ui.css", file: "src/static/ui.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/chart.js", file: "src/static/chart.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/chart.css", file: "src/static/chart.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/parts.js", file: "src/static/parts.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/parts.css", file: "src/static/parts.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/pages.css", file: "src/static/pages.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/site.css", file: "src/static/site.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/tokens.css", file: "src/static/tokens.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/layout.css", file: "src/static/layout.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/code.css", file: "src/static/code.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/appearance.js", file: "src/static/appearance.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/appearance-presets.js", file: "src/static/appearance-presets.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/diagram.js", file: "src/static/diagram.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/diagram.css", file: "src/static/diagram.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/appearance.css", file: "src/static/appearance.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/prefs.js", file: "src/static/prefs.js", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "static/prefs.css", file: "src/static/prefs.css", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/chart/"] },
  { name: "chart", file: "src/UiChart.vue", packages: ["vue", "vuetify"], forbidden: ["src/static/"] },
  { name: "map", file: "src/map/index.ts", packages: ["vue", "leaflet"], forbidden: ["src/static/", "src/index.ts", "src/chart/"] },
  // The template language: no package, and no part of the screens.
  { name: "template", file: "src/template/index.ts", packages: [], forbidden: ["src/Ui", "src/index.ts", "src/static/", "src/chart/", "src/map/"] },
  // Page arrangement that needs only Vue.
  { name: "layouts", file: "src/layouts/index.ts", packages: ["vue"], forbidden: ["src/index.ts", "src/chart/", "src/map/", "src/static/"] },
  // Not an entry of its own: a dashboard that shows a few rows must not load the list page or its engine.
  { name: "list widget", file: "src/UiListWidget.vue", packages: ["vue", "vue-router"], forbidden: ["src/index.ts", "src/UiListView", "src/UiListToolbar", "src/UiPageList", "src/lists/useList.ts", "src/lists/useUrlState", "src/lists/listViews", "src/chart/", "src/static/"] },
  // The page templates for an app without Vuetify or vue-router.
  { name: "pages", file: "src/pages/index.ts", packages: ["vue"], forbidden: ["src/index.ts", "src/chart/", "src/dialogs/", "src/static/ui."] },
  // The look rules run in the consumer's ESLint: plain JavaScript that pulls nothing.
  { name: "lint", file: "src/lint/index.js", packages: [], forbidden: ["src/Ui", "src/static/", "src/index.ts", "src/chart/"] },
  // Leaflet is an optional peer: the root entry imports neither it nor the map files.
  { name: "root", file: "src/index.ts", packages: ["vue", "vue-router", "vuetify"], forbidden: ["src/static/ui.", "src/static/chart", "src/static/language-picker", "src/static/site.css", "src/map/", "src/UiMap", "src/UiPointPicker"] },
];

const budgets = JSON.parse(readFileSync(resolve(ROOT, "tests/entryBudgets.json"), "utf8")) as Record<string, number>;

describe("entry points imported alone", () => {
  for (const entry of ENTRIES) {
    describe(entry.name, () => {
      const graph = graphOf(entry.file);

      it("imports only the packages of its column", () => {
        const extra = graph.packages.filter((name) => !entry.packages.includes(name) && !name.startsWith("node:"));
        expect(extra, `${entry.name} also pulls ${extra.join(", ")}`).toEqual([]);
      });

      it("reaches no file outside its column", () => {
        const reached = graph.files.filter((file) => entry.forbidden.some((prefix) => file.startsWith(prefix) && file !== entry.file));
        expect(reached, `${entry.name} reaches ${reached.join(", ")}`).toEqual([]);
      });

      it("stays under its size budget", () => {
        const budget = budgets[entry.name];
        expect(budget, `add "${entry.name}" to tests/entryBudgets.json (now ${String(graph.bytes)} bytes)`).toBeDefined();
        expect(graph.bytes, `${entry.name} grew past its budget: raise tests/entryBudgets.json with a reason`).toBeLessThanOrEqual(budget ?? 0);
      });
    });
  }

  it("UiSettingsCard alone does not load the page templates", () => {
    const { files } = graphOf("src/UiSettingsCard.vue");
    expect(files).toContain("src/pages/settingsCard.css");
    expect(files.filter((file) => file.startsWith("src/static/") || file === "src/pages/pages.css")).toEqual([]);
  });

  it("every entry of the budget file has a test", () => {
    expect(Object.keys(budgets).sort()).toEqual(ENTRIES.map((entry) => entry.name).sort());
  });

  it("package.json exports the chart and map entries, and leaflet is an optional peer", () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as {
      exports: Record<string, unknown>;
      dependencies?: Record<string, string>;
      peerDependencies: Record<string, string>;
      peerDependenciesMeta: Record<string, { optional?: boolean }>;
    };
    const exported = manifest.exports;
    expect(manifest.peerDependencies.leaflet).toBeDefined();
    expect(manifest.peerDependenciesMeta.leaflet?.optional).toBe(true);
    expect(manifest.dependencies?.leaflet).toBeUndefined();
    for (const key of ["./tokens.css", "./tokens.json", "./base.css", "./look.css", "./template", "./layouts", "./map", "./chart/core", "./chart","./static/ui.js", "./static/ui.css", "./static/chart.js", "./static/chart.css", "./static/parts.js", "./static/parts.css", "./static/pages.css", "./static/site.css", "./static/tokens.css", "./static/layout.css", "./static/code.css", "./static/prefs.js", "./static/prefs.css", "./static/manifest.json"]) {
      expect(Object.keys(exported), key).toContain(key);
    }
  });
});
