// B-270102-list-rows-layout-and-look: hairline rows layout, no opacity on text, two border roles,
// tokenized radii, and pointer-aware hit targets in src/lists/lists.css.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8").replace(/\/\*[\s\S]*?\*\//gu, "");

function blockOf(selector: string): string {
  const index = css.indexOf(selector);
  expect(index, `missing selector ${selector}`).toBeGreaterThanOrEqual(0);
  const start = css.indexOf("{", index);
  const end = css.indexOf("}", start);
  return css.slice(start + 1, end);
}

describe("lists.css rows layout and visual rules", () => {
  it("uses the muted role instead of opacity on text", () => {
    const allowedOpacity = [
      ".ui-list__btn:disabled",
      '.ui-list__btn[aria-pressed="true"]:disabled',
      '.ui-list__editor[aria-busy="true"]',
      ".ui-views__row:not(:hover, :focus-within) .ui-views__actions button:not([aria-pressed=\"true\"])",
      ".ui-views form > label:has(:disabled)",
    ];
    const offending: string[] = [];
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)) {
      const selector = (match[1] ?? "").trim().replace(/\s+/gu, " ");
      const body = match[2] ?? "";
      if (/\bopacity\s*:/u.test(body) && !allowedOpacity.includes(selector)) {
        offending.push(selector);
      }
    }
    expect(offending).toEqual([]);
  });

  it("defines two border roles and avoids ad-hoc border alphas", () => {
    expect(css).toContain("--ui-list-border:");
    expect(css).toContain("--ui-list-border-strong:");
    // A part outside a list (a bulk bar, a view menu) has them too: an undefined variable drops the whole border.
    const roles = blockOf(':where([class^="ui-"], [class*=" ui-"])');
    expect(roles).toContain("--ui-list-border:");
    expect(roles).toContain("--ui-list-border-strong:");
    const borderMix = [...css.matchAll(/(?<![\w-])border(?:-[a-z-]+)?\s*:\s*[^;{}]*color-mix\(/gu)];
    expect(borderMix).toEqual([]);
  });

  it("uses radius tokens instead of literal lengths (pills and 0 excluded)", () => {
    const literals = [...css.matchAll(/border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}]+)/gu)]
      .map((match) => (match[1] ?? "").trim())
      .filter((value) => /^[\d.]+(?:px|rem|em)\b/u.test(value) && !/^999/u.test(value));
    expect(literals).toEqual([]);
  });

  it("draws hairline rows at 44 px (one-line) and 56 px (two-line) with no box border per row", () => {
    const line = blockOf(".ui-list__line {");
    expect(line).toContain("min-height: 44px");
    expect(line).toContain("border: 0");
    expect(line).toContain("border-block-end: 1px solid var(--ui-list-border)");

    const twoLine = blockOf('.ui-list__line[data-lines="2"]');
    expect(twoLine).toContain("min-height: 56px");
  });

  it("keeps targets at least 32 px for fine pointers and 44 px for coarse pointers", () => {
    for (const selector of [".ui-list__btn--quiet", ".ui-list__editbtn", ".ui-list__expand", ".ui-list__line-check"]) {
      const body = blockOf(`${selector} {`);
      const height = /min-height:\s*(\d+)px/u.exec(body);
      expect(Number(height?.[1] ?? 0), selector).toBeGreaterThanOrEqual(32);
    }

    const coarseIndex = css.indexOf("@media (pointer: coarse)");
    expect(coarseIndex).toBeGreaterThanOrEqual(0);
    const coarseBlock = css.slice(coarseIndex);
    expect(coarseBlock).toContain("min-height: 44px");
    expect(coarseBlock).toContain("min-width: 44px");
    for (const selector of [
      ".ui-rowactions button.ui-list__btn",
      ".ui-list__editbtn",
      ".ui-list__expand",
      ".ui-list__btn--quiet",
      ".ui-list__line-check",
    ]) {
      expect(coarseBlock, selector).toContain(selector);
    }
  });
});
