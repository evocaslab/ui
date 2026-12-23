// B-261205-a11y-registry-keys-walk: the table of covered registry `keyboard` lines (e2e/a11yKeys.ts) stays true, and the
// number of key-naming lines with no assertion yet can only go down.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { COVERED, NAMES_A_KEY } from "../e2e/a11yKeys";
import { pages } from "../demo/registry";

/** Key-naming lines that no Playwright or Vitest assertion covers yet (B-261205-a11y-registry-keys-walk). Lower it, never raise it. */
const UNCOVERED_LINES = 48;

const lines = pages.flatMap((page) => page.keyboard.map((text, index) => ({ id: `${page.slug}:${String(index)}`, text })));
const keyLines = lines.filter((line) => NAMES_A_KEY.test(line.text));

describe("registry keyboard notes and their assertions", () => {
  it("covers only lines that exist and name a key", () => {
    const known = new Set(keyLines.map((line) => line.id));
    expect(Object.keys(COVERED).filter((id) => !known.has(id))).toEqual([]);
  });

  it("has a Playwright test for each e2e cover and a Vitest file for each vitest cover", () => {
    const e2e = resolve(process.cwd(), "e2e");
    const spec = readdirSync(e2e)
      .filter((name) => /^a11y-keys.*\.spec\.ts$/.test(name))
      .map((name) => readFileSync(resolve(e2e, name), "utf8"))
      .join("\n");
    const missing: string[] = [];
    for (const [id, cover] of Object.entries(COVERED)) {
      if ("e2e" in cover) {
        if (!spec.includes(`idOf("${id}")`)) missing.push(`${id}: no test in e2e/a11y-keys*.spec.ts`);
      } else if (!existsSync(resolve(process.cwd(), cover.vitest))) missing.push(`${id}: ${cover.vitest} is missing`);
    }
    expect(missing).toEqual([]);
  });

  it("does not let the uncovered key-naming lines grow", () => {
    const uncovered = keyLines.filter((line) => COVERED[line.id] === undefined);
    expect(uncovered.length, `uncovered: ${uncovered.map((line) => line.id).join(", ")}`).toBeLessThanOrEqual(UNCOVERED_LINES);
  });
});
