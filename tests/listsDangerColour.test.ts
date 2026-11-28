import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest returns empty CSS for `?raw`, so the file is read from disk (see AGENTS.md, component notes).
const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");

describe("lists.css danger colour", () => {
  it("has no fixed colour outside the --ui-list-danger variable", () => {
    const fixed = rules.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    const viaVariable = rules.match(/var\(--ui-list-danger, var\(--ui-danger, #b3261e\)\)/g) ?? [];
    expect(fixed.length).toBe(viaVariable.length);
    expect(viaVariable.length).toBeGreaterThan(0);
  });
});
