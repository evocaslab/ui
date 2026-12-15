// A host often styles `button` globally, also as `.page button:not(.x)` (0,2,1). The multi-select's button must out-rank
// it as `.ui-field__toggle` does, and set its own box properties (the browser check is e2e/form-controls.spec.ts).
// jsdom has no cascade for imported CSS, so the file is read (see AGENTS.md, "Component notes").
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/forms/multiSelect.css"), "utf8");
const fields = readFileSync(resolve(process.cwd(), "src/forms/fields.css"), "utf8");

/** The specificity of a selector made of classes and one element, e.g. `.a .b button.c` is [0, 3, 1]. */
function specificity(selector: string): [number, number, number] {
  const classes = selector.match(/\.[\w-]+/gu)?.length ?? 0;
  const elements = selector.replace(/\.[\w-]+/gu, "").match(/(^|[\s>+~])[a-z][\w-]*/gu)?.length ?? 0;
  return [0, classes, elements];
}

describe("the multi-select button survives a host's global button rule", () => {
  const selector = ".ui-multiselect .ui-field__box button.ui-multiselect__button.ui-multiselect__button";
  const start = css.indexOf(`${selector} {`);

  it("is at least as specific as the toggle rule", () => {
    expect(start).toBeGreaterThanOrEqual(0);
    const toggle = ".ui-field .ui-field__end button.ui-field__toggle.ui-field__toggle";
    expect(fields).toContain(`${toggle} {`);
    expect(specificity(selector)).toEqual(specificity(toggle));
    // Higher than a host's `.page button:not(.x)`.
    expect(specificity(selector)[1]).toBeGreaterThan(2);
  });

  it("sets the box properties a host reset would change", () => {
    const body = css.slice(start, css.indexOf("}", start));
    for (const property of ["margin: 0", "padding:", "border: 0", "background: transparent", "color: inherit", "font: inherit"]) {
      expect(body, property).toContain(property);
    }
  });
});
