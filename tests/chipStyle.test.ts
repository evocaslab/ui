// A host often styles `button:not(.v-btn)` globally (specificity 0,1,1). The chip and collapsible-trigger rules must
// out-rank it (two classes, 0,2,0) and read the --ui-chip-* variables, so a host sets variables, not selectors.
// jsdom has no cascade for imported CSS, so the files are read (see AGENTS.md, "Component notes").
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const rule = (css: string, selector: string): string => {
  const start = css.indexOf(`${selector} {`);
  expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("}", start));
};

describe("chip and trigger styles survive a host's global button rule", () => {
  it("keeps the chip rule at two classes and reads the chip variables", () => {
    const body = rule(read("src/shell/shell.css"), ".ui-chips .ui-chips__chip");
    for (const name of ["border", "radius", "bg", "fg"]) {
      expect(body).toContain(`var(--ui-chip-${name},`);
    }
  });

  it("keeps the collapsible trigger rule at two classes and reads the chip ground and the control radius", () => {
    const body = rule(read("src/collapsible.css"), ".ui-collapsible .ui-collapsible__trigger");
    for (const name of ["control-radius", "chip-bg"]) {
      expect(body).toContain(`var(--ui-${name},`);
    }
  });
});
