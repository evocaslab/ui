#!/usr/bin/env node
// Usage: node scripts/release/build_preset_static.mjs [write|check]
// Write the preset colour table of `src/static/appearance-presets.js` from the Vue theme panel's presets and colour
// rules (`themeColors`), so the static layer computes no contrast itself. `check` exits 1 when the table is stale.
// After `write`, run `just release-static-manifest` (the new hash).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const target = resolve(root, "src/static/appearance-presets.js");
const region = /(  \/\* BEGIN presetTable[^\n]*\*\/\n)([\s\S]*?)(  \/\* END presetTable \*\/\n)/;

const load = async (file) => (await runnerImport(resolve(root, file), { configFile: false, logLevel: "error" })).module;

/** The `var PRESETS` statement, indented by two. */
async function table() {
  const { themeColors } = await load("src/theme/themePanelState.ts");
  const { THEME_PRESETS } = await load("src/theme/themePresets.ts");
  const rows = THEME_PRESETS.map((preset) => {
    const scheme = { preset: preset.id, background: "", foreground: "", accent: "" };
    const [plain, strong] = ["default", "strong"].map((contrast) => {
      const c = themeColors(scheme, preset, contrast);
      return [c.paper, c.surface, c.ink, c.muted, c.border, c.accent, c.onAccent].join(" ");
    });
    return `    "${preset.id}": ["${preset.mode}", "${plain}", "${strong}"],\n`;
  });
  return `  var PRESETS = {\n${rows.join("")}  };\n`;
}

async function render() {
  const text = readFileSync(target, "utf8");
  if (!region.test(text)) throw new Error("appearance-presets.js has no presetTable markers");
  const code = await table();
  return text.replace(region, (_, begin, _body, end) => begin + code + end);
}

const mode = process.argv[2] ?? "write";
if (mode === "write") {
  writeFileSync(target, await render());
  console.log("wrote src/static/appearance-presets.js");
} else if (mode === "check") {
  if (readFileSync(target, "utf8") !== (await render())) {
    console.error("appearance-presets.js table is stale: run `just release-preset-build`");
    process.exit(1);
  }
  console.log("preset build ok");
} else {
  console.error("usage: build_preset_static.mjs [write|check]");
  process.exit(2);
}
