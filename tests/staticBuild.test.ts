// The classic scripts of `src/static` carry generated copies of the shared cores in `src/theme`, the modules the Vue side
// imports (B-261205-ui-static-layer-rest). `just release-static-build` writes the copies; this test fails when stale.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { DEFAULT_THEME_KEY } from "../src/theme/theme";
import { THEME_KEY } from "../src/theme/themeCore";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");

/** The module without its header comment, `import` lines and `export` keywords. */
function code(module: string): string {
  const source = read(`src/theme/${module}.js`);
  return source.slice(source.indexOf("*/\n") + 3).replace(/^import .*\n/gm, "").replace(/^export /gm, "");
}
const lines = (text: string): string[] => text.trim().split("\n").map((line) => line.trim());

const copies = [
  ["ui.js", "themeCore"],
  ["appearance.js", "themeCore"],
  ["appearance.js", "appearanceCore"],
  ["theme-init.js", "themeCore"],
  ["theme-init.js", "appearanceCore"],
] as const;

describe("static build: shared cores inlined into the classic scripts", () => {
  it.each(copies)("%s copies every line of %s, `export` removed", (file, module) => {
    const region = new RegExp(`/\\* BEGIN ${module}[^\\n]*\\*/\\n([\\s\\S]*?)\\s*/\\* END ${module} \\*/`).exec(read(`src/static/${file}`))?.[1] ?? "";
    expect(lines(region)).toEqual(lines(code(module)));
  });

  it("is the one source of the storage key", () => {
    expect(DEFAULT_THEME_KEY).toBe(THEME_KEY);
    expect(read("src/static/ui.js")).not.toMatch(/"ui\.theme\.v1"[\s\S]*"ui\.theme\.v1"/);
  });

  it.each(["themeCore", "appearanceCore"])("%s stays plain ES2019: no export, arrow or const", (module) => {
    expect(code(module)).not.toMatch(/\b(import|const|let)\b|=>/);
  });
});
