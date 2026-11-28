import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest returns empty CSS for `?raw`, so the file is read from disk (see AGENTS.md, component notes).
const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
const view = readFileSync(resolve(process.cwd(), "src/UiListView.vue"), "utf8");

describe("lists.css theme hooks", () => {
  it("reads the table font, row height and row hover from variables with the plain look as fallback", () => {
    expect(rules).toContain(".ui-list table { width: 100%; border-collapse: collapse; font: var(--ui-list-font, inherit); }");
    expect(rules).toContain(".ui-list__row > td { height: var(--ui-list-row-height, auto); }");
    expect(rules).toContain(
      '.ui-list__row[data-hovered="true"] { background: var(--ui-list-row-hover, color-mix(in srgb, currentColor 6%, transparent)); }',
    );
  });

  it("names every hook in UiListView's doc comment", () => {
    for (const name of ["--ui-list-font", "--ui-list-row-height", "--ui-list-row-hover"]) {
      expect(view).toContain(`\`${name}\``);
    }
  });
});
