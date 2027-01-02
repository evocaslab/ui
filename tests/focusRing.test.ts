// The shared focus ring (src/focus.css) and the components' own focus rules that read its tokens.
// CSS is read from disk: Vitest's CSS handling returns empty for `?raw` (see AGENTS.md, component notes).
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src");
const css = readFileSync(join(root, "focus.css"), "utf8");

function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "static" ? [] : styleFiles(path);
    return /\.(css|vue)$/u.test(entry.name) ? [path] : [];
  });
}

describe("focus.css", () => {
  it("defines the two tokens with the brand focus colour, then the theme's", () => {
    expect(css).toContain("--focus-ring: 2px solid var(--color-focus, var(--ui-focus, currentColor));");
    expect(css).toContain("--focus-offset: 2px;");
  });

  it("rings every focus-visible control with an outline and a surface halo, as a zero-specificity default", () => {
    expect(css).toMatch(/:where\(:focus-visible\) \{\s*outline: var\(--focus-ring\);\s*outline-offset: var\(--focus-offset\);\s*box-shadow: 0 0 0 var\(--focus-offset\) var\(--color-surface, Canvas\);/u);
  });

  it("has an inset variant without the halo and a label ring for hidden inputs", () => {
    expect(css).toMatch(/\.ui-focus-inset:focus-visible\) \{\s*outline-offset: calc\(var\(--focus-offset\) \* -1\);\s*box-shadow: none;/u);
    expect(css).toContain(".ui-focus-within:has(input:focus-visible)");
  });

  it("uses Highlight in forced colours", () => {
    expect(css).toMatch(/@media \(forced-colors: active\) \{[^@]*outline-color: Highlight !important;/u);
  });
});

describe("component focus rules", () => {
  it("read the shared tokens instead of a hard-coded outline", () => {
    const offenders = styleFiles(root).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => line.includes(":focus-visible") && /outline: \d+px solid/u.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});
