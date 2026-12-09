// `src/static/ui.js` carries a generated copy of `src/theme/themeCore.js`, the module `theme.ts` imports
// (B-261205-ui-static-layer-rest). `just release-static-build` writes the copy; this test fails when it is stale.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { DEFAULT_THEME_KEY } from "../src/theme/theme";
import { THEME_KEY } from "../src/theme/themeCore";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");

describe("static build: themeCore inlined into ui.js", () => {
  const source = read("src/theme/themeCore.js");
  const core = source.slice(source.indexOf("*/\n") + 3);
  const ui = read("src/static/ui.js");
  const region = /\/\* BEGIN themeCore[^\n]*\*\/\n([\s\S]*?)\s*\/\* END themeCore \*\//.exec(ui)?.[1] ?? "";

  it("copies every line of the module, `export` removed", () => {
    const expected = core.replace(/^export /gm, "").trim().split("\n").map((line) => line.trim());
    const actual = region.trim().split("\n").map((line) => line.trim());
    expect(actual).toEqual(expected);
  });

  it("is the one source of the storage key", () => {
    expect(DEFAULT_THEME_KEY).toBe(THEME_KEY);
    expect(ui).not.toMatch(/"ui\.theme\.v1"[\s\S]*"ui\.theme\.v1"/);
  });

  it("stays plain ES2019: no import, export, arrow or const in the module", () => {
    expect(core.replace(/^export /gm, "")).not.toMatch(/\b(import|const|let)\b|=>/);
  });
});
